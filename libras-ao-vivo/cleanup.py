"""Tira da fala o que um intérprete não sinalizaria: vícios ("né") e gagueira ("eu eu").

As listas ficam em cleanup.json. Edite e reabra o run.bat.
"""
import json
import re
from pathlib import Path

_LISTS = json.loads((Path(__file__).resolve().parent / "cleanup.json").read_text(encoding="utf-8"))
_ALWAYS = sorted((v.lower().split() for v in _LISTS["sempre"]), key=len, reverse=True)
_AT_END = sorted((v.lower().split() for v in _LISTS["no_fim"]), key=len, reverse=True)
_REPEATABLE = {v.lower() for v in _LISTS["repetidas"]}
_MINIMUM_TO_CUT_END = 4  # "como você tá" fica inteiro


def _key(word):
    return word.lower().strip(".,;:!?…\"'")


def clean(text: str) -> str:
    words = text.split()
    keys = [_key(w) for w in words]
    for filler in _AT_END:
        if len(keys) >= _MINIMUM_TO_CUT_END and keys[-len(filler):] == filler:
            del words[-len(filler):], keys[-len(filler):]
            break
    output, i = [], 0
    while i < len(words):
        filler = next((f for f in _ALWAYS if keys[i:i + len(f)] == f), None)
        if filler:
            i += len(filler)
            continue
        if not (output and keys[i] in _REPEATABLE and _key(output[-1]) == keys[i]):
            output.append(words[i])
        i += 1
    return " ".join(output)


# "foi", "fui", "fomos" e "foram" servem para ir e para ser. O tradutor sempre escolhe IR.
_WENT_OR_WAS = re.compile(r"\b(?:fui|foi|fomos|foram)\b(?:\s+(\S+))?", re.I)
_MOVEMENT = {"a", "à", "ao", "aos", "às", "para", "pra", "pro", "até", "embora", "lá", "aqui", "ali", "aí",
             "em", "no", "na", "nos", "nas", "com", "atrás", "buscar", "ver"}


def be_or_go(text: str, gloss: str) -> str:
    """Troca IR por SER quando a fala foi "foi bom", "fui salvo". Só age se houver um "foi" e um IR."""
    matches = _WENT_OR_WAS.findall(text)
    signs = gloss.split()
    if len(matches) != 1 or signs.count("IR") != 1:
        return gloss
    following = _key(matches[0])
    if not following or following in _MOVEMENT:   # "ele já foi", "foi para casa": continua IR
        return gloss
    return " ".join("SER" if s == "IR" else s for s in signs)
