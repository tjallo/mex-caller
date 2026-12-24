# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["ultralytics[export-litert]==8.4.254", "torch", "torchvision"]
#
# [tool.uv.sources]
# torch = { index = "pytorch-cpu" }
# torchvision = { index = "pytorch-cpu" }
#
# [[tool.uv.index]]
# name = "pytorch-cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
# ///
"""Test a dice model as the app would use it. This never trains.

Usage: uv run training/evaluate.py MODEL [--size 640] [--part test]
MODEL is a .tflite file or a best.pt. Draws the mistakes in training/data/evaluation/.
Use --part val while still changing things: the test photos are for the final check.
"""

import argparse
from collections import defaultdict
from pathlib import Path

import config
from models import load_model
from PIL import Image, ImageDraw, ImageFont
from reading import CALL, Reading, Score, parse_label, square, to_input, to_readings

CELL = 480


def draw(picture: Image.Image, dice: list, readings: list[Reading], title: str) -> Image.Image:
    """Labels in green, readings in red."""
    scale = CELL / picture.width
    picture = picture.resize((CELL, CELL))
    pen, font = ImageDraw.Draw(picture), ImageFont.load_default(20)
    for face, box in dice:
        pen.rectangle([value * scale for value in box], outline="lime", width=2)
        pen.text((box[0] * scale, box[1] * scale - 24), str(face), font=font, fill="lime", stroke_width=3, stroke_fill="black")
    for reading in readings:
        box = [value * scale for value in reading.box]
        pen.rectangle(box, outline="red", width=2)
        text = f"{reading.face} ({reading.confidence:.0%})"
        pen.text((box[0], box[3] + 2), text, font=font, fill="red", stroke_width=3, stroke_fill="black")
    pen.text((4, CELL - 18), title, font=ImageFont.load_default(12), fill="white", stroke_width=2, stroke_fill="black")
    return picture


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path)
    parser.add_argument("--size", type=int, default=640, help="only for a .pt model")
    parser.add_argument("--part", choices=("val", "test"), default="test")
    args = parser.parse_args()

    model = load_model(args.model, args.size)
    total, per_source, mistakes = Score(), defaultdict(Score), []
    for path in sorted((config.DATASET / "images" / args.part).glob("*.jpg")):
        with Image.open(path) as image:
            picture = square(image, model.size)
            text = (config.DATASET / "labels" / args.part / f"{path.stem}.txt").read_text()
            dice = parse_label(text, *image.size, model.size)
        readings = to_readings(model.run(to_input(picture)))
        good = total.add(dice, readings)
        per_source[path.stem.rsplit("-", 2)[0]].add(dice, readings)
        if not good:
            mistakes.append(draw(picture, dice, readings, path.stem))

    print(f"{args.model} at {model.size} px, {args.part} photos, a reading counts from {CALL:.0%} certainty\n")
    print(total.table())
    for source, score in sorted(per_source.items()):
        print(f"  {source:<15}{score.correct.total():>4} of {score.dice.total():<4} ({score.share():.1%})")
    if args.part == "test":
        print("\nTARGET MET" if total.passes() else "\nTARGET MISSED (98% of all dice, 95% per face)")
    if mistakes:
        sheet = Image.new("RGB", (min(4, len(mistakes)) * CELL, -(-len(mistakes) // 4) * CELL))
        for number, picture in enumerate(mistakes):
            sheet.paste(picture, (number % 4 * CELL, number // 4 * CELL))
        target = config.DATA / "evaluation" / f"mistakes-{args.part}-{model.size}.jpg"
        target.parent.mkdir(exist_ok=True)
        sheet.save(target, quality=88)
        print(f"{len(mistakes)} images with mistakes: {target}")


if __name__ == "__main__":
    main()
