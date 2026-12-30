"""Resume um teste gravado no painel. Uso: analyze_log.py [arquivo.jsonl]  (padrão: o mais recente)"""
import json
import os
import sys
from collections import Counter
from pathlib import Path
from statistics import median

# Os tipos de evento e os campos dos registros são em português: é o formato dos testes já gravados.
LOGS_DIR = Path(os.environ.get("LIBRAS_REGISTROS", r"C:\IgrejaLibras\registros"))


def summary(values):
    v = sorted(values)
    if not v:
        return "sem dados"
    return f"mediana {median(v):.1f} s, 90% até {v[int(0.9 * (len(v) - 1))]:.1f} s, máximo {v[-1]:.1f} s"


def main():
    files = sorted(LOGS_DIR.glob("*.jsonl"))
    if len(sys.argv) < 2 and not files:
        sys.exit(f"Nenhum teste gravado em {LOGS_DIR}")
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else files[-1]
    with open(path, encoding="utf-8") as f:
        events = [json.loads(line) for line in f if line.strip()]
    of_type = lambda kind: [e for e in events if e["tipo"] == kind]

    segments = {e["id"]: e for e in of_type("trecho")}
    glosses = {e["id"]: e["glosa"] for e in of_type("traduzido")}
    sign_start = {}
    ends = {e["lote"]: e["t"] for e in of_type("fim")}
    for batch in of_type("lote"):  # se o telão recarregou, vale a última vez
        duration = ends.get(batch["lote"], batch["t"] + 1000 * (1.2 + 1.7 * batch["sinais"] / batch["velocidade"])) - batch["t"]
        ids = [i for i in batch["ids"] if i in glosses]  # trecho falado antes de gravar não está no registro
        sizes = [len(glosses[i].split()) for i in ids]
        for n, i in enumerate(ids):  # posição estimada do trecho dentro do lote
            sign_start[i] = batch["t"] + duration * sum(sizes[:n]) / sum(sizes)

    print(f"Teste: {path.name}, {events[-1]['t'] / 60000:.1f} min")
    for e in of_type("comecou"):
        print(f"Ajustes: pausa {e['pausa']} ms, mínima {e.get('minima', 1)}x, máxima {e['maxima']}x, encurtar {e['encurtar']}, voz local {e['vozLocal']}, "
              f"soletrar rápido {e.get('soletrar', False)}, ritmo de intérprete {e.get('ritmoInterprete', False)}, "
              f"encurtar paradas {e.get('encurtarParadas', False)}")
    words = sum(len(s["texto"].split()) for s in segments.values())
    print(f"Trechos: {len(segments)}, com {words / max(1, len(segments)):.1f} palavras em média")
    print("Motivos do corte:", dict(Counter(s["motivo"] for s in segments.values()).most_common()))
    print("Da primeira palavra ao corte:", summary([(s["t"] - s["desde"]) / 1000 for s in segments.values()]))
    print("Do corte ao avatar (estimado dentro do lote):", summary([(sign_start[i] - s["t"]) / 1000 for i, s in segments.items() if i in sign_start]))
    print("Não chegaram ao avatar:", len(segments.keys() - sign_start.keys()))
    batches = of_type("lote")
    print(f"Lotes: {len(batches)}, {sum(b['sinais'] for b in batches)} sinais enviados de "
          f"{sum(len(g.split()) for g in glosses.values())} traduzidos")
    print("Velocidades:", dict(sorted(Counter(b["velocidade"] for b in batches).items())))
    print("Mudou de ritmo no meio do lote:", len(of_type("ritmo")), "vezes")
    print("Atraso por minuto:", " ".join(
        str(max(a["segundos"] for a in of_type("atraso") if a["t"] // 60000 == m))
        for m in sorted({a["t"] // 60000 for a in of_type("atraso")})), "(s)")
    print("Mais soletradas:", Counter(s for e in of_type("soletrados") for s in e["sinais"]).most_common(20))
    print("Erros de voz:", dict(Counter(e["erro"] for e in of_type("erroVoz"))))
    warnings = [e for e in of_type("traduzido") + of_type("fim") if e.get("aviso")]
    print("Avisos:", dict(Counter(e["aviso"] for e in warnings)))
    print(f"Corrigidos pelo Chrome depois do corte: {len(of_type('corrigido'))}")
    for e in of_type("corrigido")[:15]:
        print(f"  {e['antes']}  ->  {e['depois']}")
    print("Trechos e glosas:")
    for i, s in segments.items():
        print(f"  {s['t'] / 1000:6.1f}s [{s['motivo']}] {s['texto']}  =>  {glosses.get(i, '?')}")


if __name__ == "__main__":
    main()
