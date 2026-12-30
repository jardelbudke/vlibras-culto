"""Rode com: python tests/test_cleanup.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cleanup import be_or_go, clean

CASES = {
    "então né irmãos a gente vai falar sobre a graça de Deus tá": "então irmãos a gente vai falar sobre a graça de Deus",
    "eu eu quero dizer que que Deus é bom": "eu quero dizer que Deus é bom",
    "e aí tipo assim o Senhor falou com Moisés né": "e aí o Senhor falou com Moisés",
    "amém amém glória a Deus": "amém amém glória a Deus",          # repetição com sentido fica
    "não não faça isso": "não não faça isso",
    "como você tá": "como você tá",                                 # curto: "tá" é verbo
    "ele tá aqui com a gente": "ele tá aqui com a gente",
    "Deus é bom, né?": "Deus é bom,",
    "né": "",
    "que tipo de pessoa": "que tipo de pessoa",
    "É é o seguinte": "É o seguinte",
    "": "",
}
failures = [(given, clean(given), expected) for given, expected in CASES.items() if clean(given) != expected]
for given, got, expected in failures:
    print(f"FALHOU: {given!r} -> {got!r}, esperado {expected!r}")
print(f"{len(CASES) - len(failures)} de {len(CASES)} casos de limpeza passaram")

BE_OR_GO = [
    ("foi isso", "IR ISSO", "SER ISSO"),
    ("que foi bom", "QUE IR BOM", "QUE SER BOM"),
    ("eu fui salvo", "EU IR SALVO", "EU SER SALVO"),
    ("foi Deus que fez", "IR DEUS QUE FAZER", "SER DEUS QUE FAZER"),
    ("ele foi para Jerusalém", "ELE IR JERUSALÉM", "ELE IR JERUSALÉM"),
    ("eles foram ao templo", "ELES IR TEMPLO", "ELES IR TEMPLO"),
    ("ela foi embora", "ELA IR EMBORA", "ELA IR EMBORA"),
    ("eu fui lá ontem", "EU IR LÁ ONTEM", "EU IR LÁ ONTEM"),
    ("ele já foi", "ELE JÁ IR", "ELE JÁ IR"),
    ("ele vai para casa", "ELE IR CASA", "ELE IR CASA"),                       # sem "foi": não mexe
    ("foi bom e ele vai voltar", "IR BOM ELE IR VOLTAR", "IR BOM ELE IR VOLTAR"),  # dois IR: não arrisca
]
wrong = [(text, gloss, be_or_go(text, gloss), expected)
         for text, gloss, expected in BE_OR_GO if be_or_go(text, gloss) != expected]
for text, gloss, got, expected in wrong:
    print(f"FALHOU: {text!r} {gloss!r} -> {got!r}, esperado {expected!r}")
print(f"{len(BE_OR_GO) - len(wrong)} de {len(BE_OR_GO)} casos de ser ou ir passaram")
sys.exit(1 if failures or wrong else 0)
