"""Rode com: python tests/test_pacing.py (usa os sinais já baixados)."""
import sqlite3
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import pacing
from database import DATABASE


def curves(bundle):
    """Curvas de um sinal, lidas como o avatar as leria."""
    _, nodes = pacing.open_bundle(bundle)
    d = nodes[0][0]
    base, objects = pacing._objects(d)
    _, start, size, _ = next(o for o in objects if o[3] == 74)
    return [g[4] for g in pacing._curves(d[base + start:base + start + size])[0] if g[4]]


def duration(bundle):
    return max(keys[-1][0] for keys in curves(bundle))


con = sqlite3.connect(DATABASE.as_uri() + "?mode=ro", uri=True)
signs = [data for (data,) in con.execute("SELECT dados FROM sinais ORDER BY nome LIMIT 60")]
assert signs, "rode o install.bat para baixar os sinais"

shortened = 0
for original in signs:
    fast = pacing.tighten(original)
    shortest = pacing.tighten(original, trim_holds=True)
    if fast == original:
        continue  # arquivo fora do padrão: volta o original
    assert duration(shortest) <= duration(fast) + 1e-3, "com paradas curtas não pode demorar mais"
    shortened += duration(shortest) < duration(fast) - 0.02
    for a, b in zip(curves(fast), curves(shortest)):
        assert a[0][1] == b[0][1] and a[-1][1] == b[-1][1], "as poses do começo e do fim não mudam"
assert shortened, "nenhum sinal ficou mais curto"
print(f"{shortened} de {len(signs)} sinais ficaram mais curtos")
