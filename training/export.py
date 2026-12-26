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
"""Export the trained dice model for the browser, and check that it still gives the same answers.

Usage: uv run training/export.py [MODEL]
Without MODEL it uses training/runs/dice/weights/best.pt. Writes
apps/web/static/models/dice-<size>.tflite for the GPU (640) and the CPU (416). This never trains.
"""

import argparse
import shutil
import tempfile
from pathlib import Path

import config
from models import ExportedModel, TrainedModel, use_library
from PIL import Image
from reading import overlap, square, to_input, to_readings

SIZES = (640, 416)
TARGET = Path(__file__).resolve().parents[1] / "apps/web/static/models"
SAME = 0.99  # the share of dice that both must read the same


def export(model: Path, size: int, target: Path) -> None:
    with tempfile.TemporaryDirectory() as directory:
        copy = Path(directory) / "dice.pt"  # the library writes next to the model
        shutil.copyfile(model, copy)
        # nms=False keeps the NMS-free head, as in M2.
        made = use_library()(copy).export(format="litert", imgsz=size, nms=False, max_det=300)
        shutil.copyfile(made, target)


def compare(trained: TrainedModel, exported: ExportedModel, part: str) -> tuple[int, int]:
    """How many dice both read the same, out of all dice that either of them saw."""
    same = total = 0
    for path in sorted((config.DATASET / "images" / part).glob("*.jpg")):
        with Image.open(path) as image:
            values = to_input(square(image, exported.size))
        first, second = to_readings(trained.run(values)), to_readings(exported.run(values))
        agreed = sum(
            any(a.face == b.face and overlap(a.box, b.box) > 0.8 for b in second) for a in first
        )
        same += agreed
        total += len(first) + len(second) - agreed
    return same, total


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("model", type=Path, nargs="?", default=config.RUNS / "dice/weights/best.pt")
    parser.add_argument("--target", type=Path, default=TARGET)
    parser.add_argument("--part", choices=("val", "test"), default="test", help="photos to compare on")
    args = parser.parse_args()
    args.target.mkdir(parents=True, exist_ok=True)
    failed = False
    for size in SIZES:
        file = args.target / f"dice-{size}.tflite"
        export(args.model, size, file)
        same, total = compare(TrainedModel(args.model, size), ExportedModel(file), args.part)
        good = total > 0 and same / total >= SAME
        failed |= not good
        print(f"{file.name}: {file.stat().st_size / 1e6:.1f} MB, same answer for {same} of {total} dice"
              f" - {'OK' if good else 'NOT GOOD ENOUGH'}")
    if failed:
        raise SystemExit("The export differs too much from the trained model; don't use it.")


if __name__ == "__main__":
    main()
