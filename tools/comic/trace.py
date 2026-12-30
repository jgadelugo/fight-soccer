"""Digitises the approved drawings (docs/art/round-2) into clean, recolourable curves.

Every part below names its sheet, a polygon that cuts it out by hand (no neck, shirt, ground, ball or
marker), the colours it is made of and the point that becomes its origin. A part comes out as layers of
SVG path data in figure units: first everything it covers in ink, then each flat colour, then its shade
and light. The ink lines are what the colours leave open, so a new shirt or skin never touches them.

    python tools/comic/trace.py            writes the paths into proto/comic/art/heads.js and parts.js
    python tools/comic/trace.py --list     only says how big each part is
Development only. Needs Pillow, numpy and OpenCV. The drawings themselves never reach the game.
"""

import math
import re
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
UP = 4  # traced at four times the size, so an edge lands between two pixels

# slot: (the flat colour it lies on, samples from the sheets)
INK = {"ink": (None, ["#050302", "#120a06"])}
SKIN = {
    "skin": (None, ["#f69f50", "#ee9d58", "#fcae60", "#d9853f"]),
    "skinShade": ("skin", ["#c26a32", "#9c5628", "#b5622c"]),
}
CREST = {
    "hair": (None, ["#ffcf08", "#fccf0c"]),
    "hairShade": ("hair", ["#cb8d02", "#bd8704"]),
    "hairLight": ("hair", ["#fff070"]),
}
SHAVE = {"shave": (None, ["#583a2a", "#50392e"]), "shaveShade": ("shave", ["#3a241a", "#33211b"])}
BROWN = {
    "hair": (None, ["#4c2416", "#4a2314"]),
    "hairLight": ("hair", ["#c87a56", "#e8a884", "#8a4a32"]),
}
WHITE = {"white": (None, ["#ffffff", "#fbf4ee", "#e6dcd8"])}


def rgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], np.float32)


def grow(mask, px):
    r = max(1, int(round(abs(px) * UP)))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    return (cv2.dilate if px > 0 else cv2.erode)(mask, k)


def classify(img, inside, slots, rim, grounds, least):
    """One label a pixel. Edges between ink and a colour pass through the shades: those rims go."""
    names = list(slots)
    dist = np.stack([np.min([np.abs(img - rgb(c)).sum(2) for c in slots[n][1]], 0) for n in names])
    lab = dist.argmin(0)
    ink = names.index("ink")
    kept = np.full(lab.shape, -1)
    for i, n in enumerate(names):
        m = ((lab == i) & inside).astype(np.uint8)
        if i != ink:
            o = grow(grow(m, -rim), rim)
            m = grow(o, rim * 1.2) & m  # brings the thin tips back
        kept[m > 0] = i
    for i in range(len(names)):  # specks are the edge of something else
        count, comp, stats, _ = cv2.connectedComponentsWithStats((kept == i).astype(np.uint8))
        small = stats[:, cv2.CC_STAT_AREA] < least * UP * UP
        small[0] = False
        if i != ink:
            kept[small[comp]] = -1
    solid = ((kept >= 0) & (kept != ink)).astype(np.uint8)
    _, near = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    where = np.zeros(near.max() + 1, int)
    where[near[solid > 0]] = kept[solid > 0]
    guess = where[near]
    lum = img.max(2)
    half = np.array([rgb(slots[n][1][0]).max() * 0.6 for n in names])
    loose = (kept < 0) & inside
    kept[loose] = np.where(lum[loose] > half[guess[loose]], guess[loose], ink)
    kept[~inside] = -1
    # What the page shows through: pale, and joined to the outside.
    pale = ((img.min(2) > grounds) & inside).astype(np.uint8)
    _, comp = cv2.connectedComponents(pale | (~inside).astype(np.uint8))
    out = set(np.unique(comp[~inside])) - {0}
    page = np.isin(comp, list(out)) if out else ~inside
    page = grow(page.astype(np.uint8), 0.4) > 0
    skin = (grow(page.astype(np.uint8), 1.1) > 0) & loose
    kept[skin] = ink  # the soft outer edge of an outline is still outline
    kept[page] = -1
    for i in range(len(names)):
        count, comp, stats, _ = cv2.connectedComponentsWithStats((kept == i).astype(np.uint8))
        small = stats[:, cv2.CC_STAT_AREA] < least * UP * UP
        small[0] = False
        if i != ink:
            kept[small[comp]] = ink
    return kept, names


def bezier(p, t):
    u = 1 - t
    return (u**3)[:, None] * p[0] + (3 * u * u * t)[:, None] * p[1] + (3 * u * t * t)[:, None] * p[2] + (t**3)[:, None] * p[3]


def fit(pts, t1, t2, err):
    """Schneider's curve fitting: as few cubics as stay within err of the points."""
    n = len(pts)
    if n < 3:
        d = np.linalg.norm(pts[-1] - pts[0]) / 3
        return [np.array([pts[0], pts[0] + t1 * d, pts[-1] + t2 * d, pts[-1]])]
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    u = s / s[-1]
    for step in range(5):
        b0, b1, b2, b3 = (1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u**3
        a1, a2 = b1[:, None] * t1, b2[:, None] * t2
        c11, c12, c22 = (a1 * a1).sum(), (a1 * a2).sum(), (a2 * a2).sum()
        rest = pts - ((b0 + b1)[:, None] * pts[0] + (b2 + b3)[:, None] * pts[-1])
        x1, x2 = (a1 * rest).sum(), (a2 * rest).sum()
        det = c11 * c22 - c12 * c12
        l1 = l2 = 0
        if abs(det) > 1e-9:
            l1, l2 = (x1 * c22 - x2 * c12) / det, (c11 * x2 - c12 * x1) / det
        if l1 < 1e-3 * s[-1] or l2 < 1e-3 * s[-1] or max(l1, l2) > 3 * s[-1]:
            l1 = l2 = np.linalg.norm(pts[-1] - pts[0]) / 3
        c = np.array([pts[0], pts[0] + t1 * l1, pts[-1] + t2 * l2, pts[-1]])
        q = bezier(c, u) - pts
        e = (q * q).sum(1)
        worst = int(e.argmax())
        if e[worst] <= err * err:
            return [c]
        if e[worst] > (6 * err) ** 2:
            break
        d1 = 3 * ((1 - u) ** 2)[:, None] * (c[1] - c[0]) + 6 * (u * (1 - u))[:, None] * (c[2] - c[1]) + 3 * (u * u)[:, None] * (c[3] - c[2])
        d2 = 6 * (1 - u)[:, None] * (c[2] - 2 * c[1] + c[0]) + 6 * u[:, None] * (c[3] - 2 * c[2] + c[1])
        den = (d1 * d1).sum(1) + (q * d2).sum(1)
        u = np.clip(np.where(np.abs(den) > 1e-9, u - (q * d1).sum(1) / np.where(den == 0, 1, den), u), 0, 1)
        u = np.maximum.accumulate(u)
    worst = min(max(worst, 1), n - 2)
    a, b = max(0, worst - 3), min(n - 1, worst + 3)
    t = pts[a] - pts[b]
    t = t / (np.linalg.norm(t) or 1)
    return fit(pts[: worst + 1], t1, t, err) + fit(pts[worst:], -t, t2, err)


def curves(mask, blur, err, least, corner=48):
    """The outlines of a mask as closed runs of cubics, in sheet pixels."""
    soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), blur * UP) if blur else mask.astype(np.float32)
    found, _ = cv2.findContours((soft > 0.5).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    runs = []
    for c in found:
        if abs(cv2.contourArea(c)) < least * UP * UP or len(c) < 12:
            continue
        p = c[:, 0, :].astype(np.float64) / UP
        w = 3
        pad = np.r_[p[-w * 2 :], p, p[: w * 2]]
        k = np.exp(-np.arange(-w * 2, w * 2 + 1) ** 2 / (2 * w * w / 2.0))
        p = np.stack([np.convolve(pad[:, i], k / k.sum(), "valid") for i in (0, 1)], 1)
        n = len(p)
        r = min(int(2.2 * UP), n // 6)
        a, b = p - np.roll(p, r, 0), np.roll(p, -r, 0) - p
        ang = np.abs(np.degrees(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1))))
        cor = [i for i in range(n) if ang[i] > corner and ang[i] >= max(ang[(i + np.arange(-r, r + 1)) % n])]
        cor = [c0 for j, c0 in enumerate(cor) if j == 0 or c0 - cor[j - 1] > r // 2]
        smooth = not cor
        if smooth:
            cor = [int(ang.argmin())]
        out = []
        for j, c0 in enumerate(cor):
            c1 = cor[(j + 1) % len(cor)]
            idx = np.arange(c0, c1 + (n if c1 <= c0 else 0) + 1) % n
            q = p[idx]
            m = min(5, len(q) - 1)
            if smooth:
                t = p[(c0 + 4) % n] - p[(c0 - 4) % n]
                t1, t2 = t, -t
            else:
                t1, t2 = q[m] - q[0], q[-1 - m] - q[-1]
            t1, t2 = (t1 / (np.linalg.norm(t1) or 1), t2 / (np.linalg.norm(t2) or 1))
            out += fit(q, t1, t2, err)
        runs.append(out)
    return runs


def num(v):
    s = ("%.2f" % v).rstrip("0").rstrip(".")
    s = "0" if s in ("-0", "") else s
    return re.sub(r"^(-?)0\.", r"\1.", s)


def path(runs, to):
    """Relative commands, each measured from where the rounded pen really is."""
    d = ""
    for run in runs:
        pen = np.round(to(run[0][0]), 2)
        d += "M" + num(pen[0]) + (" " if pen[1] >= 0 else "") + num(pen[1])
        for c in run:
            q = [np.round(to(x) - pen, 2) for x in c[1:]]
            e = c[3] - c[0]
            flat = sum(abs((q1 - c[0])[0] * e[1] - (q1 - c[0])[1] * e[0]) for q1 in c[1:3])
            vals = q[2:] if flat < 0.12 * np.linalg.norm(c[3] - c[0]) else q
            s = ""
            for v in np.concatenate(vals):
                t = num(v)
                s += t if not s or t[0] == "-" else " " + t
            d += ("l" if len(vals) == 1 else "c") + s
            pen = np.round(pen + q[2], 2)
        d += "z"
    return d


SHEETS = {}


def trace(part):
    name = part["sheet"]
    if name not in SHEETS:
        SHEETS[name] = np.array(Image.open(ROOT / "docs/art/round-2" / (name + ".png")).convert("RGB"))
    poly = np.array(part["cut"], np.float64)
    x0, y0 = np.floor(poly.min(0)).astype(int) - 3
    x1, y1 = np.ceil(poly.max(0)).astype(int) + 3
    x0, y0 = max(0, x0), max(0, y0)
    img = SHEETS[name][y0:y1, x0:x1]
    big = cv2.resize(img, None, fx=UP, fy=UP, interpolation=cv2.INTER_CUBIC).astype(np.float32)
    big = cv2.bilateralFilter(big, 9, 40, 5)
    inside = np.zeros(big.shape[:2], np.uint8)
    cv2.fillPoly(inside, [np.round((poly - [x0, y0]) * UP).astype(np.int32)], 1)
    for hole in part.get("holes", []):
        cv2.fillPoly(inside, [np.round((np.array(hole) - [x0, y0]) * UP).astype(np.int32)], 0)
    slots = dict(INK, **part["slots"])
    lab, names = classify(big, inside > 0, slots, part.get("rim", 1.3), part.get("page", 214), part.get("least", 10))
    if "only" in part:  # the face's colours stay in the face: elsewhere they are the hair's light
        area, held, other = part["only"]
        m = np.zeros(lab.shape, np.uint8)
        cv2.fillPoly(m, [np.round((np.array(area) - [x0, y0]) * UP).astype(np.int32)], 1)
        lab[(m == 0) & np.isin(lab, [names.index(n) for n in held if n in names])] = names.index(other)
    if "core" in part:  # and no hair in the middle of the face
        m = np.zeros(lab.shape, np.uint8)
        cv2.fillPoly(m, [np.round((np.array(part["core"]) - [x0, y0]) * UP).astype(np.int32)], 1)
        lab[(m > 0) & np.isin(lab, [names.index(n) for n in ("hair", "hairLight")])] = names.index("skin")
    for area, slot in part.get("paint", []):  # by hand: this area, whatever is not ink there, is that slot
        m = np.zeros(lab.shape, np.uint8)
        cv2.fillPoly(m, [np.round((np.array(area) - [x0, y0]) * UP).astype(np.int32)], 1)
        hit = (m > 0) & ((lab >= 0) | (slot == "ink!"))
        slot = slot.rstrip("!")  # ink! also closes a hole that the page shows through
        if slot != "ink":
            hit &= lab != names.index("ink")
        lab[hit] = names.index(slot) if slot != "page" else -1
    for pts, wide, slot in part.get("lines", []):  # hairlines too thin to be read off the sheet
        q = [np.round((np.array(pts) - [x0, y0]) * UP).astype(np.int32)]
        m = np.zeros(lab.shape, np.uint8)
        cv2.polylines(m, q, False, 1, max(1, round(wide * UP)))
        lab[(m > 0) & (lab >= 0)] = names.index(slot)
    lab[np.isin(lab, [i for i, n in enumerate(names) if n[0] == "_"])] = -1  # the ground's shadow
    to = placer(part, x0, y0)
    err, least = part.get("err", 0.4), part.get("least", 10)
    ink = names.index("ink")
    groups = part.get("groups") or [("all", None)]

    # Which drawing a colour belongs to: the first group that asks for its slot or its place.
    own = np.full(lab.shape, len(groups) - 1)
    places = {}
    for g in range(len(groups) - 1, -1, -1):
        test = groups[g][1]
        if test is None:
            continue
        if isinstance(test[0], str):
            own[np.isin(lab, [names.index(n) for n in test if n in names])] = g
        else:
            m = np.zeros(lab.shape, np.uint8)
            cv2.fillPoly(m, [np.round((np.array(test) - [x0, y0]) * UP).astype(np.int32)], 1)
            mark = m > 0
            places[g] = mark
            own[mark & np.isin(lab, [names.index(n) for n in ("hair", "hairLight", "hairShade") if n in names])] = g
    far = [cv2.distanceTransform((~((lab >= 0) & (lab != ink) & (own == g))).astype(np.uint8), cv2.DIST_L2, 5) / UP for g in range(len(groups))]
    nearest = np.argmin(far, 0)
    for g, mark in places.items():  # the tip of a lock is all ink, and still its own
        others = np.min([far[o] for o in range(len(groups)) if o != g], 0)
        nearest[mark & (others > 6)] = g
    band = part.get("band", 7)  # ink this near to a colour is its outline too, so groups share a line
    made = []
    for g, (gname, test, *more) in enumerate(groups):
        mine = (lab >= 0) & np.where(lab == ink, (nearest == g) | (far[g] < band), own == g)
        body = mine
        if "under" in more:  # it goes on behind the others, so nothing opens when it sways
            rest = grow((lab >= 0).astype(np.uint8), -4) > 0
            body = mine | rest
        layers = [("ink", path(curves(body, 0.45, err, 40), to))]
        for want in (False, True):
            for i, n in enumerate(names):
                if n == "ink" or n[0] == "_" or bool(slots[n][0]) != want:
                    continue
                m = (lab == i) & mine
                if not want:
                    for j, o in enumerate(names):
                        if slots[o][0] == n:
                            m = m | ((lab == j) & mine)
                elif m.any():
                    m = grow(m.astype(np.uint8), 0.45) > 0  # under the ink's soft edge, so no pale rim shows
                d = path(curves(m, 0.6 if want else 0.45, err * (1.25 if want else 1), least * (1.5 if want else 1)), to)
                if d:
                    layers.append((n, d))
        made.append((gname, layers))
    return made


def placer(part, x0, y0):
    at, scale, mirror = np.array(part["at"], np.float64), part["scale"], -1 if part.get("mirror") else 1
    a = math.radians(part.get("turn", 0))
    spin = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
    bend = part.get("bend")  # a boot drawn on its toes is laid flat: everything behind the ball turns

    def to(p):
        p = np.asarray(p, np.float64) + [x0, y0]
        if bend:
            c, deg, over = np.array(bend[0], np.float64), bend[1], bend[2]
            t = min(1, max(0, (p[0] - c[0]) / over + 0.5))
            b = math.radians(deg) * t * t * (3 - 2 * t)
            d = p - c
            p = c + [d[0] * math.cos(b) - d[1] * math.sin(b), d[0] * math.sin(b) + d[1] * math.cos(b)]
        return spin @ ((p - at) / scale * [mirror * part.get("long", 1), 1])

    return to


# ---- the parts. Points are pixels of the sheet, read off by eye.
HEADS = {
    "pipoca": {
        "set": {
            "sheet": "pipoca-contact", "at": [514, 262], "scale": 7.56, "band": 7,
            "cut": [[384, 30], [672, 30], [672, 240], [622, 262], [612, 300], [590, 332], [545, 332], [527, 310], [517, 299], [513, 285], [516, 272], [510, 267], [502, 260], [497, 253.5], [489, 255], [470, 215], [440, 200], [384, 175]],
            "slots": dict(SKIN, **CREST, **SHAVE, **WHITE),
            "groups": [("crest", ["hair", "hairShade", "hairLight"], "under"), ("head", None)],
        },
        "react": {
            "sheet": "expressions", "at": [1220, 792], "scale": 11.7, "band": 9,
            "cut": [[1020, 492], [1415, 492], [1415, 880], [1370, 884], [1342, 874], [1322, 861], [1296, 847], [1258, 828], [1250, 812], [1244, 799], [1232, 800], [1221, 808], [1204, 801], [1170, 788], [1020, 800]],
            "slots": dict(SKIN, **CREST, **SHAVE, **WHITE, tongue=(None, ["#e0705f", "#cc5a50"])),
            "groups": [("crest", ["hair", "hairShade", "hairLight"], "under"), ("head", None)],
        },
    },
    "oscar": {
        # From the sheet with bodies: the mane there is far wider than on the sheet with faces.
        "set": {
            "sheet": "kit-swap", "at": [375, 190], "scale": 6.3, "band": 6,
            "cut": [[110, 8], [500, 8], [500, 194], [475, 194], [463, 189], [458, 192], [458, 233], [441, 239], [424, 239], [400, 227], [388, 215], [380, 200], [372, 199], [360, 198.5], [352, 203], [343, 211], [330, 213], [312, 210], [302, 200], [295, 189.5], [280, 188], [262, 192], [240, 191.5], [222, 196], [205, 206], [193, 216], [185, 222], [172, 224], [150, 216], [150, 200], [110, 195]],
            "slots": dict(SKIN, **BROWN, **WHITE),
            "groups": [("curl", [[290, 167], [303, 169], [322, 184], [344, 172], [356, 172], [352, 214], [312, 214], [302, 200], [293, 187]]), ("mane", ["hair", "hairLight"], "under"), ("head", None)],
            "least": 7,
            "only": ([[354, 162], [372, 162], [383, 170], [385, 160], [396, 148], [391, 133], [402, 129], [425, 135], [442, 144], [450, 138], [457, 160], [460, 190], [458, 236], [420, 238], [380, 205], [354, 196]], ["skin", "skinShade", "white"], "hairLight"),
            "paint": [
                ([[170, 180], [184, 180], [186, 203], [170, 203]], "page"),
                ([[414, 70], [437, 71], [453, 81], [459, 103], [448, 101], [434, 85], [416, 80]], "page"),
                # what the shirt hides: the dark under the curls, for when he turns his head
                ([[181, 220], [191, 213], [203, 203], [221, 193], [240, 188.5], [262, 189], [280, 185], [297, 186], [305, 199], [314, 208.5], [308, 214], [298, 217], [287, 216], [277, 213], [268, 218], [256, 221], [244, 219], [236, 216], [227, 222], [215, 226], [203, 224], [196, 226], [188, 226]], "ink!"),
            ],
            "lines": [([[426, 231], [428, 224]], 0.5, "ink"), ([[431, 232], [432, 225]], 0.5, "ink"), ([[436, 233], [437, 224]], 0.5, "ink"), ([[441, 233], [441, 222]], 0.5, "ink"), ([[446, 232], [445, 224]], 0.5, "ink"), ([[451, 231], [449, 222]], 0.5, "ink"), ([[404, 222], [408, 215]], 0.5, "ink"), ([[412, 226], [415, 219]], 0.5, "ink"), ([[419, 229], [421, 222]], 0.5, "ink")],
        },
        "react": {
            "sheet": "expressions", "at": [305, 801], "scale": 12.7, "band": 9,
            "cut": [[310, 640], [480, 640], [480, 868], [455, 884], [395, 884], [365, 876], [335, 860], [316, 842], [309, 818], [296, 818], [270, 800], [262, 770], [270, 742], [290, 736], [312, 745]],
            "slots": dict(SKIN, **BROWN, **WHITE),
            "groups": [("rest", ["hair", "hairLight"]), ("head", None)],
            "paint": [([[300, 805], [309, 811], [314, 822], [320, 842], [340, 851], [385, 865], [420, 871], [445, 869], [445, 890], [330, 890], [290, 830]], "ink")],
            "lines": [([[328, 834], [335, 825]], 1.15, "ink"), ([[328, 828], [344, 813]], 1.15, "ink"), ([[344, 842], [347, 833]], 1.15, "ink"), ([[353, 846], [356, 838]], 1.15, "ink"), ([[361, 850], [364, 841]], 1.15, "ink"), ([[369, 853], [372, 844]], 1.15, "ink"), ([[379, 857], [381, 848]], 1.15, "ink"), ([[388, 860], [390, 851]], 1.15, "ink"), ([[400, 864], [401, 855]], 1.15, "ink"), ([[412, 866], [412, 856]], 1.15, "ink"), ([[422, 866], [422, 856]], 1.15, "ink"), ([[431, 866], [430, 855]], 1.15, "ink"), ([[441, 864], [439, 853]], 1.15, "ink"), ([[449, 863], [446, 852]], 1.15, "ink"), ([[457, 861], [454, 851]], 1.15, "ink")],
        },
    },
    "chipi": {
        "set": {
            "sheet": "expressions", "at": [833, 292], "scale": 11.6, "mirror": 1, "band": 8,
            "cut": [[568, 34], [995, 34], [995, 240], [905, 250], [880, 300], [866, 320], [850, 329], [836, 327], [829, 316], [822, 312], [812, 333], [790, 351], [768, 363], [750, 376], [738, 382], [724, 383.5], [712, 383.5], [690, 375], [655, 325], [568, 325]],
            "core": [[668, 205], [690, 200], [735, 180], [770, 182], [798, 207], [803, 260], [815, 300], [790, 340], [722, 375], [668, 320]],
            "paint": [([[653, 222], [658, 222], [661, 240], [657, 246], [652, 240]], "ink!")],
            "lines": [([[733, 283], [745, 283.5], [758, 278], [768, 266]], 2.2, "ink"), ([[672, 292], [681, 297], [690, 291]], 2.2, "ink")],
            "slots": dict(SKIN, **BROWN, **WHITE, gold=(None, ["#f8d010", "#e0b000"])),
            "only": ([[645, 255], [655, 195], [700, 178], [735, 168], [765, 170], [800, 195], [808, 235], [830, 228], [870, 235], [872, 340], [720, 395], [650, 330]], ["skin", "skinShade", "white", "gold", "tongue"], "hairLight"),
            "groups": [
                ("buns", [[[640, 34], [995, 34], [995, 240], [902, 240], [886, 200], [878, 175], [860, 152], [830, 135], [800, 122], [735, 127], [700, 140], [672, 165], [655, 170], [640, 150]]][0], "under"),
                ("lock", [[560, 160], [660, 163], [677, 185], [684, 203], [661, 207], [655, 260], [651, 300], [651, 325], [560, 325]]),
                ("head", None),
            ],
        },
        "react": {
            "sheet": "expressions", "at": [872, 795], "scale": 11.6, "mirror": 1, "band": 8,
            "cut": [[582, 518], [985, 518], [985, 720], [920, 745], [914, 800], [902, 826], [885, 831], [874, 829], [868, 823], [861, 818], [857, 822], [840, 849], [815, 874], [797, 887], [785, 888.5], [772, 887], [755, 882], [740, 878], [720, 871], [700, 866], [680, 845], [582, 845]],
            "slots": dict(SKIN, **BROWN, **WHITE, gold=(None, ["#f8d010", "#e0b000"]), tongue=(None, ["#e0705f", "#cc5a50"])),
            "lines": [([[699, 811], [712, 811], [724, 806], [735, 799]], 2.2, "ink")],
            "core": [[690, 706], [720, 709], [745, 682], [775, 676], [815, 690], [838, 722], [846, 780], [850, 830], [790, 880], [690, 840], [672, 760]],
            "only": ([[640, 770], [655, 712], [676, 700], [718, 703], [745, 675], [780, 668], [820, 690], [846, 725], [852, 760], [862, 735], [880, 730], [915, 745], [915, 840], [790, 895], [680, 850]], ["skin", "skinShade", "white", "gold", "tongue"], "hairLight"),
            "groups": [
                ("buns", [[620, 518], [985, 518], [985, 725], [905, 725], [895, 690], [885, 668], [862, 645], [830, 630], [790, 616], [745, 622], [705, 640], [680, 664], [655, 672], [620, 672]], "under"),
                ("lock", [[582, 665], [682, 668], [700, 690], [716, 710], [690, 712], [672, 740], [670, 845], [582, 845]]),
                ("head", None),
            ],
        },
    },
}
BOOTDARK = {"boot": (None, ["#383838", "#303030"]), "bootLight": ("boot", ["#5a5a5a"]), "bootShade": ("boot", ["#232323"])}
PARTS = {
    "boots": {
        "chunk": {
            "sheet": "pipoca-shot", "at": [1415.5, 530.5], "scale": 5.7, "long": 0.91,  # the longest of the five on the sheet
            "cut": [[1376, 519], [1398, 519.5], [1406, 520.5], [1410, 524], [1411, 529], [1412.5, 534.5], [1416, 538.8], [1421, 539.8], [1426, 537.5], [1425.5, 530], [1428, 526], [1433, 523], [1440, 522.3], [1447, 522.5], [1454, 525], [1462, 535], [1520, 560], [1520, 575], [1511, 588], [1505, 591], [1480, 593.4], [1430, 593.6], [1395, 592.6], [1384, 590], [1378, 585], [1374, 560]],
            "slots": dict(BOOTDARK, sole=(None, ["#76d85a", "#60c050"]), soleShade=("sole", ["#2f9238", "#1f7a28"]), lace=(None, ["#a8a4a0", "#908c88"])),
            "paint": [([[1376, 589.6], [1520, 589.6], [1520, 596], [1376, 596]], "ink"), ([[1416, 583], [1429, 583], [1429, 592], [1416, 592]], "ink"), ([[1408, 526], [1414, 534], [1417, 541], [1408, 538]], "ink")],
            "rim": 0.9, "err": 0.25, "least": 5,
        },
        "stripe": {
            "sheet": "kit-swap", "at": [463, 529], "scale": 7,
            "cut": [[420, 540], [436, 530], [445, 528.5], [451, 531], [454, 541], [459, 547.5], [465, 549.5], [473, 547], [481, 539], [487, 529], [499, 522.5], [508, 524], [514, 521.5], [519, 520], [530, 526], [600, 560], [590, 607], [420, 607]],
            "slots": dict(boot=(None, ["#1c1815", "#241e1a"]), bootLight=("boot", ["#4a423c"]), white=(None, ["#ffffff", "#f4ece8", "#e8dcd4"]), _shadow=(None, ["#b2adab", "#a09b99"])),
            "rim": 0.9, "err": 0.3, "least": 6,
        },
        "sleek": {
            "sheet": "kit-swap", "at": [745, 540], "scale": 6.3, "mirror": 1, "bend": [[694, 596], 27, 44],
            "only": ([[692, 540], [738, 540], [738, 576], [692, 576]], ["white"], "bootLight"),
            "paint": [([[712, 526], [723, 526], [723, 541], [712, 541]], "boot"), ([[682, 598], [702, 593], [702, 606], [682, 610]], "page")],
            "cut": [[632, 560], [668, 535], [679, 519], [690, 514], [705, 514.5], [713, 518], [717, 527], [721, 535], [728, 539.5], [734, 536], [737, 528], [739, 518], [745, 516], [754, 521], [770, 540], [772, 590], [740, 592], [712, 610], [632, 612]],
            "slots": dict(boot=(None, ["#ff6f52", "#fb7a5e"]), bootShade=("boot", ["#d14a38", "#b83c30"]), bootLight=("boot", ["#ffa890"]), white=(None, ["#ffffff", "#fbeee8"]), _shadow=(None, ["#b2adab", "#a09b99"])),
            "rim": 0.9, "err": 0.3, "least": 6,
        },
    },
    "hands": {
        "fist": {
            "sheet": "pipoca-shot", "at": [1862, 347], "scale": 5.7,
            "cut": [[1849, 346], [1877, 346], [1884, 352], [1889, 357.5], [1892, 364], [1893, 372], [1892, 380], [1888.5, 390], [1880, 398], [1878, 412], [1830, 412], [1826, 380]],
            "slots": SKIN, "rim": 0.8, "err": 0.25, "least": 4,
        },
        "open": {
            "sheet": "pipoca-contact", "at": [271, 371], "scale": 8.17, "turn": -35,
            "cut": [[252, 360], [288, 378], [300, 400], [300, 480], [170, 480], [170, 380]],
            "slots": SKIN, "rim": 0.9, "err": 0.3, "least": 6,
        },
        "splay": {
            "sheet": "pipoca-contact", "at": [586, 384], "scale": 8.17, "turn": 90,
            "cut": [[583, 360], [620, 310], [705, 315], [705, 440], [620, 440], [583, 405]],
            "slots": SKIN, "rim": 0.9, "err": 0.3, "least": 6,
        },
    },
}


def js(groups):
    rows = []
    for name, layers in groups:
        rows.append("        " + name + ": [\n" + "".join("          ['%s', '%s'],\n" % l for l in layers) + "        ],\n")
    return "{\n" + "".join(rows) + "      }"


def write(file, table):
    f = ROOT / "proto/comic/art" / file
    text = f.read_text("utf8")
    a, b = text.index("/*TRACED*/") + 10, text.index("/*END*/")
    body = "{\n"
    for k, kinds in table.items():
        body += "    %s: {\n" % k
        for n, g in kinds.items():
            body += "      %s: %s,\n" % (n, js(g))
        body += "    },\n"
    f.write_text(text[:a] + " " + body + "  } " + text[b:], "utf8", newline="\n")


if __name__ == "__main__":
    only = [a for a in sys.argv[1:] if a[0] != "-"]
    for file, table in (("heads.js", HEADS), ("parts.js", PARTS)):
        out = {}
        for k, kinds in table.items():
            for n, part in kinds.items():
                if only and k not in only and n not in only:
                    continue
                g = trace(part)
                out.setdefault(k, {})[n] = g
                print(k, n, " ".join("%s:%d" % (a, sum(len(d) for _, d in l)) for a, l in g))
        if "--list" not in sys.argv and not only:
            write(file, out)
