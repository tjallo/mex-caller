# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=12", "numpy>=2", "pyyaml>=6"]
# ///
"""Merge the accepted dice datasets into one YOLO dataset with classes 0..5 for the faces 1..6.

Usage: uv run training/convert.py
Reads training/data/raw/, writes training/data/converted/. This never trains anything.
"""

import csv
import hashlib
import os
import random
import re
import shutil
from collections import Counter
from collections.abc import Callable, Iterable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, field
from functools import partial
from pathlib import Path

import yaml
from PIL import Image, ImageOps

DATA = Path(__file__).resolve().parent / "data"
# Images found to be unusable on the contact sheets (M3.4).
EXCLUDED = Path(__file__).resolve().parent / "excluded.csv"
IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png"}
# Dice smaller than this share of the photo get a crop, as the app crops to the throwing area.
SMALL_DIE = 0.06
TARGET_DIE = 0.10
MAX_SIDE = 1280

FACES = {
    **{str(n): n for n in range(1, 7)},
    **{name: n for n, name in enumerate(["one", "two", "three", "four", "five", "six"], 1)},
    **{f"{n}pip": n for n in range(1, 7)},
}


class Rejected(Exception):
    """The image cannot be used; the message says why."""


@dataclass(frozen=True)
class Box:
    """One die, in pixels."""

    face: int
    x1: float
    y1: float
    x2: float
    y2: float

    @property
    def side(self) -> float:
        return max(self.x2 - self.x1, self.y2 - self.y1)


@dataclass(frozen=True)
class Source:
    name: str
    # The photo an image was made from; only one image per photo is kept.
    original: Callable[[Path], str]
    keep: Callable[[Path], bool] = lambda path: True
    # Width divided by height before the images were stretched to a square.
    true_ratio: float | None = None


def before_hash(path: Path) -> str:
    """Roboflow names files <original>.rf.<hash>.jpg."""
    return re.sub(r"\.rf\..*", "", path.name)


def is_large(path: Path) -> bool:
    with Image.open(path) as image:
        return max(image.size) > 3000


SOURCES = [
    # Every photo is there twice, at 4032 and 2048 pixels. Many share a name, so use the full one.
    Source("roboflow-dice", original=lambda path: path.stem, keep=is_large),
    Source("mso3255", original=before_hash, true_ratio=4 / 3),
    Source("dice-tracker", original=before_hash),
    # The owner's photos, labelled by the agent. Photos without labels are left out.
    Source("own", original=lambda path: path.stem),
]


def parse_labels(text: str, names: list[str], width: int, height: int) -> list[Box]:
    """Read YOLO boxes or polygons. Raises Rejected for anything doubtful."""
    boxes: list[Box] = []
    for line in filter(str.strip, text.splitlines()):
        index, *values = line.split()
        name = names[int(index)]
        if name not in FACES:
            raise Rejected(f"class {name}")
        numbers = [float(value) for value in values]
        if len(numbers) == 4:
            x, y, w, h = numbers
            x1, y1, x2, y2 = x - w / 2, y - h / 2, x + w / 2, y + h / 2
        elif len(numbers) >= 6 and len(numbers) % 2 == 0:
            x1, x2 = min(numbers[::2]), max(numbers[::2])
            y1, y2 = min(numbers[1::2]), max(numbers[1::2])
        else:
            raise Rejected("unreadable label")
        if min(x1, y1) < -0.01 or max(x2, y2) > 1.01:
            raise Rejected("box outside the image")
        x1, y1, x2, y2 = (min(1.0, max(0.0, value)) for value in (x1, y1, x2, y2))
        box = Box(FACES[name], x1 * width, y1 * height, x2 * width, y2 * height)
        if min(box.x2 - box.x1, box.y2 - box.y1) < 4:
            raise Rejected("box too small")
        if box in boxes:
            continue
        if any(overlap(box, other) > 0.7 for other in boxes):
            raise Rejected("two labels on one die")
        boxes.append(box)
    if not boxes:
        raise Rejected("no labels")
    return boxes


def overlap(a: Box, b: Box) -> float:
    w = min(a.x2, b.x2) - max(a.x1, b.x1)
    h = min(a.y2, b.y2) - max(a.y1, b.y1)
    if w <= 0 or h <= 0:
        return 0.0
    areas = sum((box.x2 - box.x1) * (box.y2 - box.y1) for box in (a, b))
    return w * h / (areas - w * h)


Window = tuple[int, int, int, int]


def crop_windows(boxes: list[Box], width: int, height: int, rng: random.Random) -> list[Window]:
    """Square crops in which the dice have a normal size. Never cuts through a die."""
    typical = sorted(box.side for box in boxes)[len(boxes) // 2]
    if typical / max(width, height) >= SMALL_DIE:
        return [(0, 0, width, height)]
    windows: list[Window] = []
    left = list(boxes)
    while left:
        inside = [left[0]]
        # Off centre, so the model doesn't learn that dice are always in the middle.
        shift = (rng.uniform(-0.25, 0.25), rng.uniform(-0.25, 0.25))
        while True:
            window = window_around(inside, typical / TARGET_DIE, shift, width, height)
            touched = [box for box in boxes if touches(box, window)]
            if len(touched) == len(inside):
                break
            inside = touched
        windows.append(window)
        left = [box for box in left if box not in inside]
    return list(dict.fromkeys(windows))


def window_around(
    boxes: list[Box], side: float, shift: tuple[float, float], width: int, height: int
) -> Window:
    x1, y1 = min(box.x1 for box in boxes), min(box.y1 for box in boxes)
    x2, y2 = max(box.x2 for box in boxes), max(box.y2 for box in boxes)
    margin = max(box.side for box in boxes) / 2
    side = max(side, x2 - x1 + 2 * margin, y2 - y1 + 2 * margin)

    def place(low: float, high: float, offset: float, limit: int) -> tuple[int, int]:
        size = min(side, limit)
        room = max(0.0, size - (high - low)) / 2
        start = (low + high) / 2 - size / 2 + max(-room, min(room, offset * size))
        start = min(max(0.0, start), limit - size)
        return int(start), min(limit, int(start + size + 1))

    left, right = place(x1, x2, shift[0], width)
    top, bottom = place(y1, y2, shift[1], height)
    return left, top, right, bottom


def touches(box: Box, window: Window) -> bool:
    left, top, right, bottom = window
    return box.x1 < right and box.x2 > left and box.y1 < bottom and box.y2 > top


def to_yolo(boxes: Iterable[Box], window: Window) -> str:
    left, top, right, bottom = window
    w, h = right - left, bottom - top
    return "".join(
        f"{box.face - 1} {((box.x1 + box.x2) / 2 - left) / w:.6f} "
        f"{((box.y1 + box.y2) / 2 - top) / h:.6f} "
        f"{(box.x2 - box.x1) / w:.6f} {(box.y2 - box.y1) / h:.6f}\n"
        for box in boxes
        if touches(box, window)
    )


@dataclass
class Report:
    photos: Counter = field(default_factory=Counter)
    images: Counter = field(default_factory=Counter)
    faces: Counter = field(default_factory=Counter)
    rejected: Counter = field(default_factory=Counter)


def label_path(image: Path) -> Path:
    return image.parent.parent / "labels" / f"{image.stem}.txt"


def read_excluded(path: Path) -> dict[str, str]:
    with path.open(newline="") as file:
        return {row["image"]: row["reason"] for row in csv.DictReader(file)}


def convert(
    raw: Path, target: Path, sources: list[Source], excluded: dict[str, str] | None = None
) -> Report:
    report = Report()
    (target / "images").mkdir(parents=True)
    (target / "labels").mkdir()
    seen: set[str] = set()
    workers = max(1, min(6, (os.cpu_count() or 2) // 2))
    with (target / "manifest.csv").open("w", newline="") as file, ProcessPoolExecutor(workers) as pool:
        manifest = csv.writer(file)
        manifest.writerow(["image", "source", "photo", "raw_file"])
        for source in sources:
            paths = originals(raw / source.name, source, seen, report)
            names = yaml.safe_load((raw / source.name / "data.yaml").read_text())["names"]
            work = partial(convert_photo, names, source.name, source.true_ratio, raw, target, excluded or {})
            for path, (images, faces, problems) in zip(paths, pool.map(work, paths, chunksize=4)):
                report.photos[source.name] += bool(images)
                report.images[source.name] += len(images)
                report.faces.update(faces)
                report.rejected.update((source.name, problem) for problem in problems)
                for image in images:
                    photo = image.rsplit("-", 1)[0]
                    manifest.writerow([image, source.name, photo, path.relative_to(raw)])
    return report


def originals(folder: Path, source: Source, seen: set[str], report: Report) -> list[Path]:
    """The images to use: one per photo, and never the same file twice."""
    paths, done = [], set()
    for path in sorted(folder.rglob("*")):
        if path.suffix.lower() not in IMAGE_SUFFIXES or not source.keep(path):
            continue
        photo = source.original(path)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if photo in done or digest in seen:
            report.rejected[source.name, "copy"] += 1
            continue
        done.add(photo)
        seen.add(digest)
        paths.append(path)
    return paths


def convert_photo(
    names: list[str],
    source: str,
    true_ratio: float | None,
    raw: Path,
    target: Path,
    excluded: dict[str, str],
    path: Path,
) -> tuple[list[str], list[int], list[str]]:
    """Write the images and labels of one photo. Returns the images, the faces and the problems."""
    # Turning the pixels upright and saving anew also drops metadata such as the location.
    image = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    if true_ratio:
        image = image.resize((image.width, round(image.width / true_ratio)))
    try:
        if not label_path(path).is_file():
            raise Rejected("no labels")
        boxes = parse_labels(label_path(path).read_text(), names, *image.size)
    except Rejected as reason:
        return [], [], [str(reason)]
    photo_id = hashlib.sha256(str(path.relative_to(raw)).encode()).hexdigest()[:12]
    written, faces, problems = [], [], []
    for number, window in enumerate(crop_windows(boxes, *image.size, random.Random(photo_id))):
        name = f"{source}-{photo_id}-{number}"
        if name in excluded:
            problems.append(excluded[name])
            continue
        crop = image.crop(window)
        crop.thumbnail((MAX_SIDE, MAX_SIDE))
        crop.info.clear()
        crop.save(target / "images" / f"{name}.jpg", quality=92)
        text = to_yolo(boxes, window)
        (target / "labels" / f"{name}.txt").write_text(text)
        written.append(f"{name}.jpg")
        faces += [int(line[0]) + 1 for line in text.splitlines()]
    return written, faces, problems


def main() -> None:
    target = DATA / "converted"
    shutil.rmtree(target, ignore_errors=True)  # only ever written by this script
    report = convert(DATA / "raw", target, SOURCES, read_excluded(EXCLUDED))
    for source in SOURCES:
        print(f"{source.name}: {report.photos[source.name]} photos, {report.images[source.name]} images")
        for (name, reason), count in sorted(report.rejected.items()):
            if name == source.name:
                print(f"  left out {count}: {reason}")
    print("dice per face:", ", ".join(f"{n}: {report.faces[n]}" for n in range(1, 7)))
    print(f"total: {sum(report.images.values())} images in {target}")


if __name__ == "__main__":
    main()
