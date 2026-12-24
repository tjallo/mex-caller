# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=12"]
# ///
"""Draw every labelled die on one sheet per face, to spot wrong labels.

Usage: uv run training/contact_sheet.py
Reads training/data/converted/, writes training/data/sheets/face-<n>.jpg and an index with the
image behind each numbered cell.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

DATA = Path(__file__).resolve().parent / "data"
CELL = 84
COLUMNS = 20


def main() -> None:
    target = DATA / "sheets"
    target.mkdir(exist_ok=True)
    dice: dict[int, list[tuple[str, Image.Image]]] = {face: [] for face in range(1, 7)}
    for label in sorted((DATA / "converted/labels").glob("*.txt")):
        with Image.open(DATA / "converted/images" / f"{label.stem}.jpg") as opened:
            image = opened.convert("RGB")
        for line in label.read_text().splitlines():
            index, x, y, w, h = map(float, line.split())
            half = max(w * image.width, h * image.height) * 0.62
            cx, cy = x * image.width, y * image.height
            crop = image.crop((int(cx - half), int(cy - half), int(cx + half), int(cy + half)))
            dice[int(index) + 1].append((label.stem, crop.resize((CELL, CELL))))

    font = ImageFont.load_default(13)
    for face, cells in dice.items():
        rows = -(-len(cells) // COLUMNS)
        sheet = Image.new("RGB", (COLUMNS * CELL, max(1, rows) * CELL))
        draw = ImageDraw.Draw(sheet)
        for number, (_, crop) in enumerate(cells):
            corner = (number % COLUMNS * CELL, number // COLUMNS * CELL)
            sheet.paste(crop, corner)
            draw.text(corner, str(number), font=font, fill="lime", stroke_width=2, stroke_fill="black")
        sheet.save(target / f"face-{face}.jpg", quality=90)
        index = "".join(f"{number} {name}\n" for number, (name, _) in enumerate(cells))
        (target / f"face-{face}.txt").write_text(index)
        print(f"face {face}: {len(cells)} dice")


if __name__ == "__main__":
    main()
