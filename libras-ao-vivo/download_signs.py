"""Baixa os sinais do dicionário público do VLibras. Pode ser interrompido e retomado."""
import json
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from urllib.parse import quote

from database import open_database

SITE = "https://dicionario2.vlibras.gov.br"
SIGNS_URL = SITE + "/static/BUNDLES/2018.3.1/WEBGL/BR/"
CONNECTIONS = 4  # serviço público: não aumentar
# Vêm primeiro, para o sistema já ser útil com o download pela metade.
FIRST_SIGNS = """JESUS DEUS IGREJA AMAR ORAR BÍBLIA PECADO GRAÇA FÉ LOUVAR CRUZ SALVAR PASTOR ESPÍRITO_SANTO
ALELUIA&IGREJA PESSOA VIDA CORAÇÃO PALAVRA SENHOR PAI FILHO MÃE FAMÍLIA CÉU PAZ PERDOAR AJUDAR OBRIGADO
BOM DIA NOITE HOJE EU VOCÊ ELE NÓS NÃO SIM TER QUERER PODER FALAR OUVIR VER""".split()


def download(name):
    """Devolve (nome, dados), (nome, None) se não houver animação, ou (nome, erro)."""
    error = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(SIGNS_URL + quote(name, safe=""), timeout=30) as r:
                data = r.read()
                # O catálogo público traz alguns arquivos que não são animações.
                return name, data if data.startswith(b"UnityFS") else None
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return name, None
            error = e
        except OSError as e:
            error = e
        time.sleep(2 ** attempt)
    return name, error


def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else None
    con = open_database()
    with urllib.request.urlopen(SITE + "/bundles", timeout=60) as r:
        names = [unicodedata.normalize("NFC", n) for n in json.load(r)]
    con.execute("INSERT OR REPLACE INTO info VALUES ('total', ?)", (str(len(set(names))),))
    con.commit()
    downloaded = {n for (n,) in con.execute("SELECT nome FROM sinais UNION SELECT nome FROM ausentes")}
    existing = set(names)
    order = dict.fromkeys([n for n in FIRST_SIGNS if n in existing] + names)
    remaining = [n for n in order if n not in downloaded][:limit]
    print(f"{len(existing)} sinais no catálogo; faltam {len(remaining)}.", flush=True)

    started, completed, failures, in_a_row = time.time(), 0, 0, 0
    pending = iter(remaining)
    with ThreadPoolExecutor(CONNECTIONS) as pool:
        active = {pool.submit(download, n) for _, n in zip(range(CONNECTIONS * 2), pending)}
        while active:
            finished, active = wait(active, return_when=FIRST_COMPLETED)
            for f in finished:
                name, data = f.result()
                if isinstance(data, bytes):
                    con.execute("INSERT OR REPLACE INTO sinais VALUES (?, ?)", (name, data))
                elif data is None:
                    con.execute("INSERT OR IGNORE INTO ausentes VALUES (?)", (name,))
                in_a_row = in_a_row + 1 if isinstance(data, Exception) else 0
                failures += isinstance(data, Exception)
                completed += 1
                if completed % 200 == 0:
                    con.commit()
                    minutes = (time.time() - started) / completed * (len(remaining) - completed) / 60
                    print(f"{completed}/{len(remaining)}  faltam cerca de {minutes:.0f} min", flush=True)
                if in_a_row < 15 and (following := next(pending, None)) is not None:
                    active.add(pool.submit(download, following))
    con.commit()
    if in_a_row >= 15:
        print("O site parou de responder. Rode de novo mais tarde: continua de onde parou.")
        return 1
    print(f"Concluído. Falhas: {failures}." + (" Rode de novo para completar." if failures else ""))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
