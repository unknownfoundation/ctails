"""Draw the bar's four names as outlines: for each product "Cloud" in its face's light weight and the product's word
in its heavy weight, each drawn as an SVG and written as a data: address into views/navigation/wordmarks.css, with the
widths (in em) the bar's style (views/navigation/site-bar.css) reads.
Run with a Python that has fontTools and brotli:  python wordmarks.py <shared folder>"""
import re
import sys
from collections.abc import Callable
from pathlib import Path

FACES = {
    "soup":    ("besley/besley-normal-2.woff2",     {"wght": 400}, {"wght": 800}, "Soup"),
    "balloon": ("fredoka/fredoka-normal-1.woff2",   {"wght": 400}, {"wght": 600}, "Balloon"),
    "forest":  ("fraunces/fraunces-normal-2.woff2", {"wght": 400, "opsz": 16}, {"wght": 800, "opsz": 16}, "Forest"),
    "sunset":  ("outfit/outfit-normal-1.woff2",     {"wght": 300}, {"wght": 700}, "Sunset"),
}

def kern_pairs(font):
    """Pair adjustments of the 'kern' feature (GPOS type 2, both formats), as {(left, right): x advance}."""
    out = {}
    if "GPOS" not in font: return out
    gpos = font["GPOS"].table
    idx = set()
    for fr in gpos.FeatureList.FeatureRecord:
        if fr.FeatureTag == "kern": idx.update(fr.Feature.LookupListIndex)
    for i in idx:
        for st in gpos.LookupList.Lookup[i].SubTable:
            if st.LookupType == 9: st = st.ExtSubTable
            if st.LookupType != 2: continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for g, ps in zip(cov, st.PairSet):
                    for r in ps.PairValueRecord:
                        v = r.Value1.XAdvance if r.Value1 and hasattr(r.Value1, "XAdvance") else 0
                        if v: out.setdefault((g, r.SecondGlyph), v)
            else:
                c1, c2 = st.ClassDef1.classDefs, st.ClassDef2.classDefs
                for g in cov:
                    rec = st.Class1Record[c1.get(g, 0)].Class2Record
                    for g2 in font.getGlyphOrder():
                        r = rec[c2.get(g2, 0)]
                        v = r.Value1.XAdvance if r.Value1 and hasattr(r.Value1, "XAdvance") else 0
                        if v: out.setdefault((g, g2), v)
    return out

def draw(path: Path, axes: dict[str, int], text: str) -> tuple[str, float, float, float, float]:
    """Place the glyph outlines in a common box for the four nameplates."""
    # The stylesheet writer also accepts already drawn outlines without these optional font dependencies.
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer

    font = instancer.instantiateVariableFont(TTFont(str(path)), axes)
    upm, cmap, gs, hmtx = font["head"].unitsPerEm, font.getBestCmap(), font.getGlyphSet(), font["hmtx"]
    # A common box keeps all four wordmarks aligned within plates of the same height.
    asc, desc = round(0.95 * upm), round(-0.30 * upm)
    # Besley is wide and large on its body: its name is drawn a little smaller so that the four read as one size.
    shrink = 0.9 if "besley" in str(path) else 1.0
    kern = kern_pairs(font)
    k = 1000 / upm   # every face drawn on a grid of 1000 to the em, whole numbers
    names = [cmap[ord(c)] for c in text]
    x, d = 0, []
    for i, g in enumerate(names):
        if i and (names[i - 1], g) in kern: x += kern[(names[i - 1], g)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (k * shrink, 0, 0, -k * shrink, x * k * shrink, 0)))
        d.append(pen.getCommands())
        x += hmtx[g][0]
    space = hmtx[cmap[32]][0]
    outline = re.sub(r"-?\d+\.\d+", lambda m: str(round(float(m.group()))), " ".join(d))
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {round(-asc * k)} {round(x * k * shrink)} {round((asc - desc) * k)}">'
           f'<path d="{outline}"/></svg>\n')
    return svg, x * shrink / upm, (asc - desc) / upm, desc / upm, space * shrink / upm

def drawing_address(svg: str) -> str:
    return "data:image/svg+xml," + svg.strip().replace('"', "'").replace("<", "%3C").replace(">", "%3E").replace("#", "%23")


def write_wordmarks(
    shared: Path,
    draw_word: Callable[[Path, dict[str, int], str], tuple[str, float, float, float, float]] = draw,
) -> None:
    """Keep the outlines with their dimensions so the bar can read them from a local page."""
    css = [
        "/* The bar's four names as drawn word-marks, made by wordmarks.py from the products' own faces (do not edit by hand).\n"
        "   They are data: addresses because a page opened from its file may not use another file as a mask.\n"
        "   Sizes are in em of the name's size: the two words' widths, the line's height, its descent, a space. */"
    ]
    for product, (file, light, heavy, word) in FACES.items():
        font = shared / "assets" / "fonts" / file
        cloud, cloud_width, height, descent, space = draw_word(font, light, "Cloud")
        name, name_width, _, _, _ = draw_word(font, heavy, word)
        css.append(
            f'.fam-{product} {{ --wm-cloud-w: {cloud_width:.3f}; --wm-word-w: {name_width:.3f}; '
            f'--wm-h: {height:.3f}; --wm-d: {descent:.3f}; --wm-sp: {space:.3f};\n'
            f'  --wm-cloud: url("{drawing_address(cloud)}");\n  --wm-word: url("{drawing_address(name)}"); }}'
        )
        print(product, len(cloud), len(name))
    (shared / "views" / "navigation" / "wordmarks.css").write_text("\n".join(css) + "\n", encoding="utf-8")


if __name__ == "__main__":
    write_wordmarks(Path(sys.argv[1]))
