"""Servidor local do Libras ao vivo: páginas, tradutor e sinais. Só atende esta máquina."""
import atexit
import hmac
import json
import logging
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import unicodedata
from functools import lru_cache
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from cleanup import be_or_go, clean
from database import DATA_DIR, open_database
from pacing import tighten

PORT = int(os.environ.get("LIBRAS_PORTA", "8765"))
ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
LOGS_DIR = Path(os.environ.get("LIBRAS_REGISTROS", DATA_DIR.parent / "registros"))
# Glosas que o tradutor erra. Edite corrections.json e reabra o run.bat.
CORRECTIONS = json.loads((ROOT / "corrections.json").read_text(encoding="utf-8"))
# Aceita um ou mais sinais seguidos; os mais longos têm preferência.
CORRECTIONS_PATTERN = re.compile(
    r"(?<!\S)(?:" + "|".join(map(re.escape, sorted(CORRECTIONS, key=len, reverse=True))) + r")(?!\S)"
) if CORRECTIONS else None
# Acesso de fora deste computador (celular, por um túnel https). Só liga com LIBRAS_EXTERNO=1, e quem
# chega de fora precisa do código, que vem no link e fica guardado em um cookie.
EXTERNAL = os.environ.get("LIBRAS_EXTERNO") == "1"
CODE_FILE = DATA_DIR.parent / "codigo-celular.txt"
NO_CODE_PAGE = ("<!DOCTYPE html><meta charset=utf-8><meta name=viewport content='width=device-width'>"
                "<title>Libras ao vivo</title><p style='font:18px sans-serif;margin:2rem'>"
                "Abra pelo link completo, com o código de acesso.").encode()
BODY_LIMIT = 20_000
LOG_LIMIT = 500_000
FUNNEL_PORTS = (443, 8443, 10000)  # as únicas que o Tailscale Funnel aceita; 443 não aparece no link
HOSTS = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
CONTENT_TYPES = {".js": "text/javascript; charset=utf-8", ".html": "text/html; charset=utf-8"}
# "Obrigado" de agradecimento: o tradutor o confunde com o verbo obrigar ("fui obrigado a sair").
OBLIGE = re.compile(r"\bobrig\w*", re.I)
THANKS = re.compile(
    r"(?<!\bfui )(?<!\bfoi )(?<!\bé )(?<!\bsou )(?<!\bser )(?<!\bera )(?<!\bsendo )(?<!\bestá )(?<!\bestou )(?<!\bsido )"
    r"\bobrigad[oa]\b", re.I)

log = logging.getLogger("libras")


def access_code():
    """O mesmo código vale entre uma abertura e outra. Para trocar, apague o arquivo."""
    try:
        code = CODE_FILE.read_text(encoding="ascii").strip()
    except (OSError, UnicodeError):
        code = ""
    if len(code) < 10:
        code = secrets.token_urlsafe(9)
        CODE_FILE.parent.mkdir(parents=True, exist_ok=True)
        CODE_FILE.write_text(code, encoding="ascii")
    return code


CODE = access_code().encode() if EXTERNAL else b""
translator = None
translator_status = "loading"
translator_lock = threading.Lock()
log_lock = threading.Lock()
local = threading.local()


def database():
    if not hasattr(local, "con"):
        local.con = open_database()
    return local.con


def load_translator():
    global translator, translator_status
    try:
        from vlibras_translator import translate as vlibras

        loaded = vlibras.Translator()
        loaded.translate("Bom dia, igreja.", neural=False)  # carrega os modelos antes do culto
        translator, translator_status = loaded, "rules"
        log.info("Tradutor pronto")
    except Exception:
        translator_status = "unavailable"
        log.exception("O tradutor não carregou; o painel usará palavra por palavra")


@lru_cache(maxsize=2000)
def translate(text: str) -> str:
    cleaned = clean(text)
    if not cleaned:
        return ""  # só vícios de fala: nada a sinalizar
    with translator_lock:
        gloss = translator.translate(cleaned, neural=False)
    gloss = be_or_go(cleaned, " ".join(gloss.split()))
    if len(OBLIGE.findall(text)) == 1:
        right = "OBRIGADO" if THANKS.search(text) else "OBRIGAR"
        gloss = re.sub(r"(?<!\S)OBRIGA(?:R|DO)(?!\S)", right, gloss)
    return CORRECTIONS_PATTERN.sub(lambda m: CORRECTIONS[m[0]], gloss) if CORRECTIONS_PATTERN else gloss


def sign(name):
    row = database().execute("SELECT dados FROM sinais WHERE nome=?", (name,)).fetchone()
    return row and row[0]


@lru_cache(maxsize=400)  # cerca de 100 KB cada
def fast_sign(name):
    data = sign(name)
    return data and tighten(data)


@lru_cache(maxsize=400)
def shortest_sign(name):
    data = sign(name)
    return data and tighten(data, trim_holds=True)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def respond(self, status, body=b"", content_type="application/json", cache="no-cache", extras=()):
        self.send_response(status)
        for name, value in extras:
            self.send_header(name, value)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def reply_json(self, status, data):
        self.respond(status, json.dumps(data, ensure_ascii=False).encode())

    def has_code(self):
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get("libras")
        except CookieError:
            return False
        return bool(cookie) and hmac.compare_digest(cookie.value.encode(), CODE)

    def valid_host(self):
        if self.headers.get("Host") in HOSTS:
            return True
        if EXTERNAL and self.has_code():
            return True
        self.close_connection = True
        if EXTERNAL:
            self.respond(403, NO_CODE_PAGE, "text/html; charset=utf-8")
            return False
        self.reply_json(403, {"error": "endereço não permitido"})
        return False

    def do_GET(self):
        parts = urlsplit(self.path)
        given = parse_qs(parts.query).get("code", [""])[0]
        if EXTERNAL and given and self.headers.get("Host") not in HOSTS:
            # Primeiro acesso pelo link: guarda o código no aparelho e tira-o do endereço.
            if hmac.compare_digest(given.encode(), CODE):
                cookie = f"libras={CODE.decode()}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax"
                self.respond(302, extras=[("Location", "/panel.html?phone=1"), ("Set-Cookie", cookie)])
            else:
                self.close_connection = True
                self.respond(403, NO_CODE_PAGE, "text/html; charset=utf-8")
            return
        if not self.valid_host():
            return
        path = unquote(parts.path)
        if path == "/status":
            con = database()
            total = con.execute("SELECT valor FROM info WHERE chave='total'").fetchone()
            missing = con.execute("SELECT count(*) FROM ausentes").fetchone()[0]
            self.reply_json(200, {
                "translator": translator_status,
                "signs": con.execute("SELECT count(*) FROM sinais").fetchone()[0],
                "total": max(0, int(total[0]) - missing) if total else 0,
            })
        elif path.startswith(("/signs/", "/fast-signs/", "/shortest-signs/")):
            _, folder, name = path.split("/", 2)
            name = unicodedata.normalize("NFC", name)
            read = {"signs": sign, "fast-signs": fast_sign, "shortest-signs": shortest_sign}[folder]
            data = read(name)
            if data:
                self.respond(200, data, "application/octet-stream", "max-age=86400")
            else:
                self.respond(404)  # o avatar soletra a palavra
        else:
            file = (WEB / (path.lstrip("/") or "panel.html")).resolve()
            if not file.is_relative_to(WEB) or not file.is_file():
                self.respond(404)
                return
            content_type = CONTENT_TYPES.get(file.suffix) or mimetypes.guess_type(file.name)[0] or "application/octet-stream"
            self.respond(200, file.read_bytes(), content_type)

    def record(self, body):
        """Acrescenta eventos ao registro do teste. O nome do arquivo vem do horário de início."""
        try:
            request = json.loads(body)
            name = time.strftime("%Y-%m-%d_%H-%M-%S", time.localtime(request["start"] / 1000))
            lines = "".join(json.dumps(e, ensure_ascii=False) + "\n" for e in request["events"])
        except (ValueError, KeyError, TypeError, OSError, OverflowError):
            self.reply_json(400, {"error": "registro inválido"})
            return
        with log_lock:
            LOGS_DIR.mkdir(parents=True, exist_ok=True)
            with open(LOGS_DIR / f"{name}.jsonl", "a", encoding="utf-8") as file:
                file.write(lines)
        self.reply_json(200, {"file": f"{name}.jsonl"})

    def do_POST(self):
        if not self.valid_host():
            return
        size = int(self.headers.get("Content-Length") or 0)
        limit = {"/translate": BODY_LIMIT, "/record": LOG_LIMIT}.get(self.path, 0)
        if not 0 < size <= limit:
            self.close_connection = True
            self.reply_json(400, {"error": "pedido inválido"})
            return
        body = self.rfile.read(size)
        if self.path == "/record":
            self.record(body)
            return
        if translator is None:
            self.reply_json(503, {"error": "tradutor não está pronto"})
            return
        try:
            gloss = translate(json.loads(body)["text"].strip())
            exists = "SELECT 1 FROM sinais WHERE nome=?"
            missing = [s for s in gloss.split()
                       if not s.startswith("[") and not database().execute(exists, (s,)).fetchone()]
            self.reply_json(200, {"gloss": gloss, "missing": missing})
        except Exception:
            log.exception("Falha ao traduzir")
            self.reply_json(500, {"error": "falha ao traduzir"})


def open_windows(chrome):
    """Painel e telão no mesmo perfil do Chrome, para conversarem entre si."""
    options = [
        chrome, rf"--user-data-dir={DATA_DIR.parent / 'chrome'}", "--no-first-run",
        "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
    ]
    subprocess.Popen([*options, "--new-window", f"http://localhost:{PORT}/panel.html"])
    time.sleep(2)
    subprocess.Popen([*options, f"--app=http://localhost:{PORT}/screen.html"])


def open_tunnel():
    """Publica a porta por um link https do Tailscale (Funnel) e mostra o endereço para o celular."""
    suffix = f"/?code={CODE.decode()}"
    exe = shutil.which("tailscale") or r"C:\Program Files\Tailscale\tailscale.exe"
    if os.environ.get("LIBRAS_TUNEL") == "0" or not Path(exe).is_file():
        log.info("Acesso de fora ligado. Abra um túnel https para a porta %s e acrescente ao endereço: %s", PORT, suffix)
        return
    try:
        status = subprocess.run([exe, "status", "--json"], capture_output=True, timeout=15, check=True)
        name = json.loads(status.stdout)["Self"]["DNSName"].rstrip(".")
        for public_port in FUNNEL_PORTS:
            # Se a porta já serve outro programa, o Tailscale encerra na hora: tenta a próxima.
            tunnel = subprocess.Popen([exe, "funnel", f"--https={public_port}", str(PORT)], stdout=subprocess.DEVNULL)
            time.sleep(4)
            if tunnel.poll() is None:
                break
    except (OSError, subprocess.SubprocessError, ValueError, KeyError):
        log.exception("Não consegui abrir o link pelo Tailscale. Ele está instalado e conectado?")
        return
    atexit.register(tunnel.terminate)
    if tunnel.poll() is not None:
        log.error("O Tailscale não abriu o link. Rode 'tailscale funnel %s' em outra janela para ver o motivo.", PORT)
        return
    address = name if public_port == 443 else f"{name}:{public_port}"
    log.info("NO CELULAR, ABRA:  https://%s%s", address, suffix)
    log.info("Quem tiver esse link consegue usar o sistema. Ao fechar esta janela, o link para de funcionar.")


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    open_database().close()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=load_translator, daemon=True).start()
    log.info("Libras ao vivo em http://localhost:%s  (feche esta janela para encerrar)", PORT)
    if len(sys.argv) > 1:
        threading.Thread(target=open_windows, args=(sys.argv[1],), daemon=True).start()
    if EXTERNAL:
        threading.Thread(target=open_tunnel, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
