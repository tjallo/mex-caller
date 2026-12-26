"""Reads dice from model output exactly as the app does (apps/web/src/lib/detector), and scores it."""

from collections import Counter
from dataclasses import dataclass, field

import numpy as np
from PIL import Image

PADDING = 114
DETECT = 0.25  # the app ignores anything below this
CALL = 0.6  # the app stays silent below this (MIN_CONFIDENCE)
SAME_DIE = 0.5
FOUND = 0.3  # a reading belongs to a die when the boxes overlap at least this much

Box = tuple[float, float, float, float]  # corners, in input pixels


@dataclass(frozen=True)
class Reading:
    face: int
    confidence: float
    box: Box


def fit(width: int, height: int, size: int) -> tuple[int, int, int, int]:
    """Where the image lands in the square input: x, y, width, height."""
    scale = size / max(width, height)
    w, h = int(width * scale + 0.5), int(height * scale + 0.5)
    return (size - w) // 2, (size - h) // 2, w, h


def square(image: Image.Image, size: int) -> Image.Image:
    x, y, w, h = fit(*image.size, size)
    result = Image.new("RGB", (size, size), (PADDING,) * 3)
    result.paste(image.convert("RGB").resize((w, h), Image.Resampling.BILINEAR), (x, y))
    return result


def to_input(picture: Image.Image) -> np.ndarray:
    return (np.asarray(picture, np.float32) / 255).transpose(2, 0, 1)[None]


def overlap(a: Box, b: Box) -> float:
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    if w <= 0 or h <= 0:
        return 0.0
    areas = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1])
    return w * h / (areas - w * h)


def to_readings(rows: np.ndarray) -> list[Reading]:
    """Rows of x1, y1, x2, y2, score, class. Overlapping boxes are dropped whatever their class."""
    kept: list[Reading] = []
    for x1, y1, x2, y2, confidence, index in sorted(rows.tolist(), key=lambda row: -row[4]):
        if confidence < DETECT or not 0 <= index <= 5:
            continue
        reading = Reading(int(index) + 1, confidence, (x1, y1, x2, y2))
        if all(overlap(reading.box, other.box) <= SAME_DIE for other in kept):
            kept.append(reading)
    return kept


def parse_label(text: str, width: int, height: int, size: int) -> list[tuple[int, Box]]:
    """The labelled dice of an image, in input pixels."""
    left, top, across, down = fit(width, height, size)
    dice = []
    for line in text.splitlines():
        index, x, y, w, h = line.split()
        x, w = float(x) * across + left, float(w) * across
        y, h = float(y) * down + top, float(h) * down
        dice.append((int(index) + 1, (x - w / 2, y - h / 2, x + w / 2, y + h / 2)))
    return dice


def pair(dice: list[tuple[int, Box]], readings: list[Reading]) -> tuple[list[Reading | None], list[Reading]]:
    """The reading of every die, and the readings that belong to no die."""
    options = sorted(
        ((overlap(box, reading.box), d, r) for d, (_, box) in enumerate(dice) for r, reading in enumerate(readings)),
        reverse=True,
    )
    found: list[Reading | None] = [None] * len(dice)
    used: set[int] = set()
    for amount, d, r in options:
        if amount >= FOUND and found[d] is None and r not in used:
            found[d] = readings[r]
            used.add(r)
    return found, [reading for r, reading in enumerate(readings) if r not in used]


@dataclass
class Score:
    """Counts dice as the app would call them: a reading below CALL is not correct."""

    dice: Counter = field(default_factory=Counter)  # per face
    correct: Counter = field(default_factory=Counter)
    confusion: Counter = field(default_factory=Counter)  # (face, read), read is "unsure" or "missed"
    extra: int = 0  # confident readings where there is no die
    images: int = 0
    good_images: int = 0

    def add(self, dice: list[tuple[int, Box]], readings: list[Reading]) -> bool:
        """Adds an image. Returns whether everything in it is right."""
        found, extra = pair(dice, readings)
        sure_extra = [reading for reading in extra if reading.confidence >= CALL]
        good = not sure_extra
        for (face, _), reading in zip(dice, found):
            if reading is None:
                read = "missed"
            elif reading.confidence < CALL:
                read = "unsure"
            else:
                read = str(reading.face)
            self.dice[face] += 1
            self.correct[face] += read == str(face)
            self.confusion[face, read] += 1
            good &= read == str(face)
        self.extra += len(sure_extra)
        self.images += 1
        self.good_images += good
        return good

    def share(self, face: int | None = None) -> float:
        if face is None:
            return self.correct.total() / max(1, self.dice.total())
        return self.correct[face] / max(1, self.dice[face])

    def passes(self) -> bool:
        """The target of M3: 98% of all dice, and no face below 95%."""
        return self.share() >= 0.98 and all(self.share(face) >= 0.95 for face in range(1, 7))

    def table(self) -> str:
        reads = [*map(str, range(1, 7)), "unsure", "missed"]
        lines = ["shows  read as " + "".join(f"{read:>7}" for read in reads) + "   correct"]
        for face in range(1, 7):
            counts = "".join(f"{self.confusion[face, read] or '.':>7}" for read in reads)
            lines.append(f"{face:>5}          {counts}{self.share(face):>9.1%}")
        lines += [
            f"dice found and read correctly: {self.correct.total()} of {self.dice.total()} ({self.share():.1%})",
            f"readings where there is no die: {self.extra}",
            f"images that are completely right: {self.good_images} of {self.images}",
        ]
        return "\n".join(lines)
