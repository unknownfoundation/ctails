"""Fetch the Latin files of a few open-licensed (SIL OFL) font families once, so no page loads a font host.

Run: python3 -I -B scripts/generate/fetch-fonts.py   Writes <family>/*.woff2 and fonts.css into the shared font folder,
src/shared/assets/fonts/. A page links fonts.css by a relative path; nothing on it asks another host for a font.
"""
import re
import sys
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parents[2] / "src" / "shared" / "assets" / "fonts"
BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
LATIN_MARKER = "/* latin */"
FAMILIES = {
    "fraunces": "Fraunces:ital,opsz,wght@0,9..144,300..900;1,9..144,300..900",
    "besley": "Besley:ital,wght@0,400..900;1,400..900",
    "atkinson-hyperlegible": "Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700",
    "fredoka": "Fredoka:wght@300..700",
    "outfit": "Outfit:wght@300..800",
    "source-serif-4": "Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700",
}
# A face whose own line box is far taller than its letters gets a smaller one. Besley's is 1.25 em above the baseline
# and 0.425 em below (1.675 em), so a selection of its text stands well above and below the plate the text lies on.
# The box here is 1.05 and 0.225 em: the same difference between the two (0.825 em), so in a line of a set height the
# baseline does not move and no letter shifts; only the selection and the bare line box are lower. Safari reads no
# override and keeps the font's own.
BOX = {"besley": "  ascent-override: 105%;\n  descent-override: 22.5%;\n  line-gap-override: 0%;\n"}
SHEET_ERRORS = (OSError, UnicodeError)
GENERATION_ERRORS = (OSError, ValueError)


def get(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": BROWSER})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


def read_fonts() -> tuple[list[str], dict[Path, bytes]]:
    """Read the complete set before replacing any face the held stylesheet can load."""
    faces: list[str] = []
    fonts: dict[Path, bytes] = {}
    for folder, query in FAMILIES.items():
        try:
            sheet = get(f"https://fonts.googleapis.com/css2?family={query}&display=swap").decode("utf-8")
        except SHEET_ERRORS as error:
            raise ValueError(f"{folder}: stylesheet: {error}") from error
        sections = sheet.split(LATIN_MARKER)[1:]
        if not sections:
            raise ValueError(f"{folder}: no Latin face in the stylesheet")
        for number, section in enumerate(sections, start=1):
            face = f"{folder}: Latin face {number}"
            rule = re.match(r"\s*(@font-face\s*\{[^{}]*\})", section)
            if rule is None:
                raise ValueError(f"{face}: expected a complete font-face rule")
            block = rule.group(1)
            url = re.search(r"url\((https://[^)]+\.woff2)\)", block)
            style = re.search(r"font-style:\s*(\w+)", block)
            if url is None or style is None:
                raise ValueError(f"{face}: expected a WOFF2 URL and font style")
            name = Path(folder) / f"{folder}-{style.group(1)}-{number}.woff2"
            try:
                fonts[name] = get(url.group(1))
            except OSError as error:
                raise ValueError(f"{face}: {error}") from error
            block = block.replace(url.group(1), name.as_posix())
            if folder in BOX:
                block = re.sub(r"(src:[^\n]*\n)", lambda match: match.group(1) + BOX[folder], block, count=1)
            faces.append(block)
    return faces, fonts


def main() -> int:
    """Publish the stylesheet after the files it references."""
    try:
        faces, fonts = read_fonts()
        for name, content in fonts.items():
            path = HERE / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
        (HERE / "fonts.css").write_text(
            "/* Open-licensed faces (SIL OFL 1.1), Latin only, fetched once by scripts/generate/fetch-fonts.py. No page loads a font host. */\n"
            + "\n".join(faces)
            + "\n",
            encoding="utf-8",
        )
    except GENERATION_ERRORS as error:
        print(error, file=sys.stderr)
        return 1
    print(f"{len(FAMILIES)} families, {len(fonts)} files, fonts.css written with {len(faces)} faces")
    return 0


if __name__ == "__main__":
    sys.exit(main())
