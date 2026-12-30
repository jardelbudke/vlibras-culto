"""Encurta a subida e a descida dos braços de cada sinal, sem mexer no sinal em si.

Cada arquivo do VLibras começa com o avatar em repouso e volta para perto do repouso no fim.
Aqui mudamos só os tempos dessas duas pontas. Se o arquivo não for como o esperado, volta o original.
"""
import math
import struct
from statistics import median

SPEEDUP = 2.5           # quantas vezes mais rápidas ficam a subida e a descida
MAX_RISE = 0.6          # segundos do original que podem ser apertados em cada ponta
MAX_FALL = 0.4
IN_SIGN = 0.6           # considera "sinal" a pose a 60% da distância típica do repouso
FRAME = 1 / 30
# "Encurtar paradas" (teste): trechos quase parados no meio do sinal
STILL = 0.2             # fração da velocidade típica abaixo da qual os braços e mãos estão quase parados
MIN_HOLD = 0.1          # segundos; pausas menores ficam como estão
HOLD_SPEEDUP = 2.5


class UnknownFormat(Exception):
    """O arquivo não tem a estrutura dos sinais do VLibras."""


def _decompress(s, size):  # LZ4
    o = bytearray()
    i, end = 0, len(s)
    while i < end:
        token = s[i]
        i += 1
        n = token >> 4
        if n == 15:
            while True:
                n += s[i]
                i += 1
                if s[i - 1] != 255:
                    break
        o += s[i:i + n]
        i += n
        if i >= end:
            break
        back = s[i] | s[i + 1] << 8
        i += 2
        n = token & 15
        if n == 15:
            while True:
                n += s[i]
                i += 1
                if s[i - 1] != 255:
                    break
        n += 4
        p = len(o) - back
        if back >= n:
            o += o[p:p + n]
        else:
            o += (bytes(o[p:]) * (n // back + 1))[:n]
    if len(o) != size:
        raise UnknownFormat("bloco incompleto")
    return bytes(o)


def open_bundle(b):
    """Devolve (cabeçalho, lista de arquivos internos) de um pacote UnityFS."""
    if b[:8] != b"UnityFS\0":
        raise UnknownFormat("não é UnityFS")
    p = b.index(b"\0", b.index(b"\0", 12) + 1) + 1
    header = b[:p]
    _, comp, desc, flags = struct.unpack_from(">QIII", b, p)
    p += 20
    if flags & 0x80:
        raise UnknownFormat("índice no fim")
    info = _block(b[p:p + comp], desc, flags)
    p += comp
    q, parts = 20, []
    for _ in range(struct.unpack_from(">I", info, 16)[0]):
        d, c, m = struct.unpack_from(">IIH", info, q)
        q += 10
        parts.append(_block(b[p:p + c], d, m))
        p += c
    data = b"".join(parts)
    nodes = []
    count = struct.unpack_from(">I", info, q)[0]
    q += 4
    for _ in range(count):
        start, size, m = struct.unpack_from(">QQI", info, q)
        z = info.index(b"\0", q + 20)
        nodes.append((data[start:start + size], m, info[q + 20:z + 1]))
        q = z + 1
    return header, nodes


def _block(b, size, flags):
    if flags & 63 == 0:
        return b
    if flags & 63 in (2, 3):
        return _decompress(b, size)
    raise UnknownFormat("compressão")


def close_bundle(header, nodes):
    """Monta o pacote sem compressão: ele só anda dentro deste computador."""
    data = b"".join(n[0] for n in nodes)
    info = bytes(16) + struct.pack(">IIIHI", 1, len(data), len(data), 0x40, len(nodes))
    start = 0
    for d, m, name in nodes:
        info += struct.pack(">QQI", start, len(d), m) + name
        start += len(d)
    return header + struct.pack(">QIII", len(header) + 20 + len(info) + len(data), len(info), len(info), 0x40) + info + data


def _objects(d):
    """Posição da tabela de objetos: [(onde está a entrada, início, tamanho, classe)]."""
    _, _, version, base = struct.unpack_from(">IIII", d, 0)
    if version != 17:
        raise UnknownFormat("versão")
    p = d.index(b"\0", 20) + 1
    _, has_tree, n = struct.unpack_from("<iBi", d, p)
    p += 9
    classes = []
    for _ in range(n):
        class_id = struct.unpack_from("<i", d, p)[0]
        classes.append(class_id)
        p += 7 + (32 if class_id == 114 else 16)
        if has_tree:
            nodes, texts = struct.unpack_from("<ii", d, p)
            p += 8 + nodes * 24 + texts
    n = struct.unpack_from("<i", d, p)[0]
    p += 4
    result = []
    for _ in range(n):
        p = (p + 3) & ~3
        _, start, size, t = struct.unpack_from("<qIIi", d, p)
        result.append((p, start, size, classes[t]))
        p += 20
    return base, result


# Um tipo de curva: bytes por pose-chave, números por valor, textos e bytes que vêm depois.
ROTATION, VECTOR, NUMBER = (88, 4, 1, 0), (68, 3, 1, 0), (28, 1, 2, 16)


def _curves(o):
    """Lê as curvas do clipe. Cada chave é (tempo, valor, entrada, saída, pesos)."""
    p = 0

    def integer():
        nonlocal p
        v = struct.unpack_from("<i", o, p)[0]
        p += 4
        if not 0 <= v < 100000:
            raise UnknownFormat("contagem")
        return v

    def skip_text():
        nonlocal p
        n = integer()
        p = (p + n + 3) & ~3

    skip_text()
    if o[p:p + 2] != b"\1\0":        # legado e sem compressão
        raise UnknownFormat("tipo de clipe")
    p += 4
    groups = []
    for curve_type in (ROTATION, None, VECTOR, VECTOR, VECTOR, NUMBER):
        if curve_type is None:
            if integer():
                raise UnknownFormat("rotação comprimida")
            continue
        stride, k, texts, tail = curve_type
        shape = struct.Struct(f"<{1 + 3 * k}fi{2 * k}f")
        for _ in range(integer()):
            start = p
            n = integer()
            keys = []
            for v in shape.iter_unpack(o[p:p + n * stride]):
                keys.append((v[0], v[1:1 + k], v[1 + k:1 + 2 * k], v[1 + 2 * k:1 + 3 * k], v[1 + 3 * k:]))
            if any(not a[0] < b[0] for a, b in zip(keys, keys[1:])) or any(c[4][0] for c in keys):
                raise UnknownFormat("chaves")
            p += n * stride
            groups.append((start, p, shape, k, keys))
            p += 12
            for _ in range(texts):
                skip_text()
            p += tail
    if integer():
        raise UnknownFormat("curva de objeto")
    if struct.unpack_from("<f", o, p)[0] not in (24.0, 25.0, 30.0, 60.0):
        raise UnknownFormat("quadros por segundo")
    return groups, p


def _between(a, b, t):
    """Valor e inclinação da curva entre duas chaves (mesma conta da Unity)."""
    h = b[0] - a[0]
    s = (t - a[0]) / h
    v, m = [], []
    for y0, y1, m0, m1 in zip(a[1], b[1], a[3], b[2]):
        if math.isinf(m0) or math.isinf(m1):     # degrau
            v.append(y0)
            m.append(math.inf)
            continue
        m0 *= h
        m1 *= h
        c2, c3 = 3 * (y1 - y0) - 2 * m0 - m1, 2 * (y0 - y1) + m0 + m1
        v.append(y0 + s * (m0 + s * (c2 + s * c3)))
        m.append((m0 + s * (2 * c2 + 3 * s * c3)) / h)
    return tuple(v), tuple(m)


def value_at(keys, t):
    if t <= keys[0][0]:
        return keys[0][1]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0]:
            return _between(a, b, t)[0]
    return keys[-1][1]


def _angle(a, b):
    na, nb = math.hypot(*a), math.hypot(*b)
    return math.acos(min(1, abs(sum(x * y for x, y in zip(a, b))) / (na * nb or 1)))


def edges(groups):
    """(fim da subida, começo da descida, duração), em segundos do original."""
    duration = max((g[4][-1][0] for g in groups if g[4]), default=0)
    rotations = [g[4] for g in groups if g[3] == 4 and len(g[4]) > 1]
    if duration < 0.8 or not rotations:
        raise UnknownFormat("curto demais")
    n = round(duration / FRAME)
    distance = [0.0] * (n + 1)
    for keys in rotations:
        rest = keys[0][1]
        for i in range(n + 1):
            distance[i] += _angle(value_at(keys, i * FRAME), rest)
    threshold = IN_SIGN * median(distance[n // 4:n - n // 4 + 1])
    if threshold <= 0:
        raise UnknownFormat("parado")
    rise = next(i for i, x in enumerate(distance) if x >= threshold) * FRAME
    fall = next(i for i, x in enumerate(reversed(distance)) if x >= threshold) * FRAME
    return min(rise, MAX_RISE), duration - min(fall, MAX_FALL), duration


def _holds(groups, rise, fall, duration):
    """Intervalos (início, fim) quase parados entre a subida e a descida."""
    rotations = [g[4] for g in groups if g[3] == 4 and len(g[4]) > 1]
    n = round(duration / FRAME)
    poses = [[value_at(keys, i * FRAME) for keys in rotations] for i in range(n + 1)]
    speed = [sum(map(_angle, a, b)) for a, b in zip(poses, poses[1:])]
    limit = STILL * median(speed)
    holds, start = [], None
    first, last = math.ceil(rise / FRAME), int(fall / FRAME)
    for i in range(first, last + 1):
        if i < last and speed[i] < limit:
            start = i if start is None else start
        elif start is not None:
            if (i - start) * FRAME >= MIN_HOLD:
                holds.append((start * FRAME, i * FRAME))
            start = None
    return holds


def _time_map(rise, fall, duration, holds=()):
    """Trechos (início, fim, quantas vezes mais rápido). O trecho vizinho ao sinal freia aos poucos."""
    middle = (1 + SPEEDUP) / 2
    sign, begin = [], rise
    for start, end in holds:
        sign += [(begin, start, 1), (start, end, HOLD_SPEEDUP)]
        begin = end
    sign.append((begin, fall, 1))
    spans = [(0, rise * .7, SPEEDUP), (rise * .7, rise, middle), *sign,
             (fall, fall + (duration - fall) * .3, middle), (fall + (duration - fall) * .3, duration, SPEEDUP)]
    return [x for x in spans if x[1] - x[0] > 1e-4]


def _rewrite(keys, spans):
    """Põe chaves nos limites dos trechos e troca os tempos; a forma da curva não muda."""
    if len(keys) < 2:
        return keys
    full = list(keys)
    for t, _, _ in spans[1:]:
        for i, (a, b) in enumerate(zip(full, full[1:])):
            if a[0] + 1e-4 < t < b[0] - 1e-4:
                v, m = _between(a, b, t)
                full.insert(i + 1, (t, v, m, m, a[4]))
                break
    result, elapsed = [], 0.0
    starts = []
    for a, b, r in spans:
        starts.append(elapsed)
        elapsed += (b - a) / r
    for t, v, in_slope, out_slope, weights in full:
        before = max((i for i, x in enumerate(spans) if x[0] < t - 1e-4), default=0)
        after = max((i for i, x in enumerate(spans) if x[0] <= t + 1e-4), default=0)
        a, _, r = spans[before]
        r2 = spans[after][2]
        result.append((starts[before] + (t - a) / r, v,
                       tuple(x * r for x in in_slope), tuple(x * r2 for x in out_slope), weights))
    return result


def tighten(b, trim_holds=False):
    """Recebe o arquivo de um sinal e devolve outro, com as pontas (e, se pedido, as paradas) mais curtas."""
    try:
        return _tighten(b, trim_holds)
    except (UnknownFormat, struct.error, IndexError, ValueError, StopIteration):
        return b


def _tighten(b, trim_holds):
    header, nodes = open_bundle(b)
    if len(nodes) != 1:
        raise UnknownFormat("mais de um arquivo")
    d = nodes[0][0]
    base, objects = _objects(d)
    if [x[3] for x in objects].count(74) != 1:
        raise UnknownFormat("sem clipe único")
    output = bytearray(d[:base])
    for entry, start, size, class_id in sorted(objects, key=lambda x: x[1]):
        o = d[base + start:base + start + size]
        if class_id == 74:
            groups, _ = _curves(o)
            rise, fall, duration = edges(groups)
            holds = _holds(groups, rise, fall, duration) if trim_holds else ()
            spans = _time_map(rise, fall, duration, holds)
            parts, p = [], 0
            for begin, end, shape, _, keys in groups:
                new_keys = _rewrite(keys, spans)
                parts += [o[p:begin], struct.pack("<i", len(new_keys))]
                parts += [shape.pack(t, *v, *i, *s, *w) for t, v, i, s, w in new_keys]
                p = end
            o = b"".join(parts) + o[p:]
        output += bytes(-(len(output) - base) % 8)
        struct.pack_into("<II", output, entry + 8, len(output) - base, len(o))
        output += o
    struct.pack_into(">I", output, 4, len(output))
    return close_bundle(header, [(bytes(output), nodes[0][1], nodes[0][2])])
