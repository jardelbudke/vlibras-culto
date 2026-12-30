"""Rode com: python tests/test_server.py. O Tailscale é simulado: nada é publicado."""
import json
import logging
import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import server


def open_tunnel_with(busy):
    """Abre o túnel com as portas https de `busy` ocupadas; devolve o que apareceu na janela."""
    messages = []
    handler = logging.Handler()
    handler.emit = lambda record: messages.append(record.getMessage())
    server.log.handlers = [handler]
    server.log.setLevel(logging.INFO)
    status = json.dumps({"Self": {"DNSName": "pc.exemplo.ts.net."}})
    server.shutil.which = lambda name: sys.executable
    server.subprocess.run = lambda *a, **k: SimpleNamespace(stdout=status)
    server.subprocess.Popen = lambda args, **k: SimpleNamespace(
        poll=lambda: 1 if any(f"--https={port}" in args for port in busy) else None, terminate=lambda: None)
    server.time.sleep = lambda seconds: None
    server.open_tunnel()
    return "\n".join(messages)


assert "https://pc.exemplo.ts.net/?code=" in open_tunnel_with(busy=[])
assert "https://pc.exemplo.ts.net:8443/?code=" in open_tunnel_with(busy=[443])
assert "https://pc.exemplo.ts.net:10000/?code=" in open_tunnel_with(busy=[443, 8443])
failed = open_tunnel_with(busy=[443, 8443, 10000])
assert "não abriu" in failed and "NO CELULAR" not in failed
print("túnel: 4 casos passaram")
