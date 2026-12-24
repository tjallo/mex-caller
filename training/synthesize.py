# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=12", "numpy>=2"]
# ///
"""Render synthetic photos of dice, to cover what the real photos lack.

Usage: uv run training/synthesize.py [--count 1500] [--seed 1]
Writes training/data/synthetic/. Distances are in die widths; the table is the plane z = 0.
This never trains anything.
"""

import argparse
import io
import math
import os
import shutil
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import partial
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")  # one process per core instead

import numpy as np
from PIL import Image, ImageFilter

DATA = Path(__file__).resolve().parent / "data"
SIZE = 640
BLOCK = 8192  # rays handled at once
CORNER = 0.27  # distance of a pip from the middle of its face
PIPS = {
    1: [(0, 0)],
    2: [(-1, -1), (1, 1)],
    3: [(-1, -1), (0, 0), (1, 1)],
    4: [(-1, -1), (-1, 1), (1, -1), (1, 1)],
    5: [(-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)],
    6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)],
}
DICE = [  # body, pips
    ((238, 236, 228), (18, 18, 20)),
    ((225, 215, 190), (120, 20, 20)),
    ((165, 22, 26), (240, 238, 232)),
    ((24, 24, 28), (238, 238, 238)),
    ((22, 48, 130), (238, 238, 238)),
    ((20, 110, 55), (238, 238, 238)),
    ((228, 186, 30), (130, 20, 15)),
    ((92, 28, 120), (238, 238, 238)),
    ((225, 95, 25), (240, 240, 240)),
    ((196, 160, 116), (40, 24, 14)),
]
SKIN = [(236, 188, 160), (210, 155, 120), (160, 105, 75), (95, 62, 45)]


def normalize(v: np.ndarray) -> np.ndarray:
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)


class Noise:
    """Smooth random values that repeat after 256 units."""

    def __init__(self, rng: np.random.Generator):
        self.grid = rng.random((256, 256))

    def at(self, x: np.ndarray, y: np.ndarray) -> np.ndarray:
        x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - x0, y - y0
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        g = lambda dx, dy: self.grid[(y0 + dy) & 255, (x0 + dx) & 255]  # noqa: E731
        top = g(0, 0) * (1 - fx) + g(1, 0) * fx
        return top * (1 - fy) + (g(0, 1) * (1 - fx) + g(1, 1) * fx) * fy

    def layers(self, x: np.ndarray, y: np.ndarray, count: int = 4) -> np.ndarray:
        total = sum(self.at(x * 2**i + 17 * i, y * 2**i + 31 * i) / 2**i for i in range(count))
        return total / sum(1 / 2**i for i in range(count))


@dataclass
class Die:
    face: int
    centre: np.ndarray
    turn: np.ndarray  # rows are the die's own axes in the world; the third points up
    sides: dict[tuple[int, int], int]  # (axis, sign) -> value
    radius: float
    body: np.ndarray
    pips: np.ndarray
    shine: float

    def distance(self, p: np.ndarray) -> np.ndarray:
        q = np.abs((p - self.centre) @ self.turn.T) - (0.5 - self.radius)
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - self.radius

    def bounds(self):
        return [(self.centre, 0.88)]

    def surface(self, p: np.ndarray, n: np.ndarray) -> tuple[np.ndarray, np.ndarray, float]:
        local = (p - self.centre) @ self.turn.T
        axis = np.abs(local).argmax(-1)
        colour = np.tile(self.body, (len(p), 1))
        n = n.copy()
        for (side_axis, sign), value in self.sides.items():
            on = np.flatnonzero((axis == side_axis) & (np.sign(local[:, side_axis]) == sign))
            u, v = [a for a in range(3) if a != side_axis]
            for pu, pv in PIPS[value]:
                offset = local[on][:, [u, v]] - np.array([pu, pv]) * CORNER
                apart = np.linalg.norm(offset, axis=-1)
                ink = np.clip((0.1 - apart) / 0.012, 0, 1)[:, None]
                colour[on] = colour[on] * (1 - ink) + self.pips * ink
                # Pips are little hollows.
                n[on] -= ink * 5 * (offset[:, :1] * self.turn[u] + offset[:, 1:] * self.turn[v])
        return colour, normalize(n), self.shine


@dataclass
class Hand:
    joints: list[tuple[np.ndarray, np.ndarray, float]]  # from, to, thickness
    colour: np.ndarray

    def distance(self, p: np.ndarray) -> np.ndarray:
        total = np.zeros(len(p))
        for a, b, r in self.joints:
            t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            total += np.exp(-7 * (np.linalg.norm(p - a - t[:, None] * (b - a), axis=-1) - r))
        return -np.log(np.maximum(total, 1e-30)) / 7

    def bounds(self):
        # Spheres along each part. The parts melt together, which adds up to 0.35.
        spheres = []
        for a, b, r in self.joints:
            length = np.linalg.norm(b - a)
            pieces = max(1, round(length / (2 * r)))
            half = length / pieces / 2
            for k in range(pieces):
                spheres.append((a + (b - a) * (k + 0.5) / pieces, math.hypot(half, r) + 0.35 + half * 0.2))
        return spheres

    def surface(self, p, n):
        return np.tile(self.colour, (len(p), 1)), n, 0.08


@dataclass
class Cup:
    centre: np.ndarray
    radius: float
    height: float
    colour: np.ndarray

    def distance(self, p: np.ndarray) -> np.ndarray:
        q = p - self.centre
        around = np.linalg.norm(q[:, :2], axis=-1)
        wall = np.maximum(np.abs(around - self.radius) - 0.1, np.abs(q[:, 2] - self.height / 2) - self.height / 2)
        floor = np.maximum(around - self.radius, np.abs(q[:, 2] - 0.1) - 0.1)
        return np.minimum(wall, floor)

    def bounds(self):
        return [(self.centre + [0, 0, self.height / 2], math.hypot(self.radius + 0.1, self.height / 2))]

    def surface(self, p, n):
        return np.tile(self.colour, (len(p), 1)), n, 0.35


def random_die(rng: np.random.Generator, xy: np.ndarray, body, pips, radius: float) -> Die:
    values = [(1, 6), (2, 5), (3, 4)]
    rng.shuffle(values)
    sides = {}
    for axis, pair in enumerate(values):
        a, b = pair if rng.random() < 0.5 else pair[::-1]
        sides[axis, 1], sides[axis, -1] = int(a), int(b)
    angle = rng.uniform(0, 2 * math.pi)
    turn = np.array([[math.cos(angle), math.sin(angle), 0], [-math.sin(angle), math.cos(angle), 0], [0, 0, 1]])
    return Die(sides[2, 1], np.array([*xy, 0.5]), turn, sides, radius, body, pips, rng.uniform(0.1, 0.7))


def random_hand(rng: np.random.Generator, target: np.ndarray, from_angle: float) -> Hand:
    out = np.array([math.cos(from_angle), math.sin(from_angle), 0])
    across = np.array([-out[1], out[0], 0])
    height = rng.uniform(0.6, 2.2)
    palm = target + out * 3.6 + [0, 0, height + 0.6]
    joints = [(palm, palm + out * 9 + [0, 0, 1.5], 1.35), (palm - across, palm + across, 1.1)]
    for k in range(4):
        root = palm + across * (k - 1.5) * 0.85
        reach = 3.0 - abs(k - 1.4) * 0.35
        knuckle = root - out * reach * 0.55 + [0, 0, 0.35]
        joints += [(root, knuckle, 0.42), (knuckle, knuckle - out * reach * 0.5 - [0, 0, height * 0.6], 0.38)]
    side = 1 if rng.random() < 0.5 else -1
    joints.append((palm + across * side * 1.2, palm + across * side * 2.1 - out * 1.7 - [0, 0, 0.4], 0.45))
    return Hand(joints, np.array(SKIN[rng.integers(len(SKIN))], float) * rng.uniform(0.9, 1.05))


def table(rng: np.random.Generator):
    """A function from table positions to colours, and how glossy the table is."""
    noise, kind = Noise(rng), rng.choice(["wood", "wood", "dark wood", "felt", "felt", "cloth", "plain", "tiles", "print"])
    angle = rng.uniform(0, math.pi)
    jitter = lambda colour: np.clip(np.array(colour, float) * rng.uniform(0.8, 1.2, 3), 4, 250)  # noqa: E731

    def turned(p):
        return p[:, 0] * math.cos(angle) + p[:, 1] * math.sin(angle), p[:, 1] * math.cos(angle) - p[:, 0] * math.sin(angle)

    if "wood" in kind:
        base = jitter((62, 38, 24) if kind == "dark wood" else (168, 118, 72))
        plank, rings = rng.uniform(3, 9), rng.uniform(3, 9)

        def colour(p):
            x, y = turned(p)
            board = np.floor(y / plank)
            grain = noise.layers(x * 0.12 + board * 37, y * 1.4 + board * 11)
            lines = 0.5 + 0.5 * np.sin(grain * rings * 6.3 + noise.at(x * 0.8, y * 14) * 1.5)
            shade = 0.72 + 0.3 * lines + 0.18 * (noise.grid[(board * 7).astype(int) & 255, 3] - 0.5)
            seam = np.abs(y / plank - np.round(y / plank)) * plank < 0.035
            return base * (shade * np.where(seam, 0.45, 1))[:, None]

        return colour, rng.uniform(0.05, 0.5)
    if kind in ("felt", "cloth"):
        colours = [(20, 82, 48), (24, 60, 110), (120, 22, 30), (34, 34, 38)] if kind == "felt" else [(205, 198, 185), (150, 60, 55), (70, 90, 120)]
        base, weave = jitter(colours[rng.integers(len(colours))]), rng.uniform(9, 22)

        def colour(p):
            x, y = turned(p)
            fibres = noise.at(x * weave, y * weave) if kind == "felt" else 0.5 + 0.25 * (np.sin(x * weave) + np.sin(y * weave))
            return base * (0.78 + 0.2 * fibres + 0.22 * noise.layers(x * 0.3, y * 0.3))[:, None]

        return colour, 0.0
    if kind == "tiles":
        a, b, side = jitter((190, 185, 175)), jitter((110, 105, 100)), rng.uniform(2, 7)

        def colour(p):
            x, y = turned(p)
            odd = (np.floor(x / side) + np.floor(y / side)) % 2
            return np.where(odd[:, None] > 0, a, b) * (0.85 + 0.25 * noise.layers(x, y))[:, None]

        return colour, rng.uniform(0.1, 0.4)
    if kind == "print":  # coloured blobs, like a game board, a beer mat or a magazine
        palette = np.array([jitter(rng.integers(20, 240, 3)) for _ in range(5)])
        scale = rng.uniform(0.25, 0.9)

        def colour(p):
            x, y = turned(p)
            pick = np.clip(((noise.layers(x * scale, y * scale, 3) - 0.25) * 10).astype(int), 0, 4)
            return palette[pick] * (0.9 + 0.15 * noise.at(x * 9, y * 9))[:, None]

        return colour, rng.uniform(0, 0.3)
    base = jitter(rng.integers(40, 225, 3))
    return lambda p: base * (0.85 + 0.25 * noise.layers(p[:, 0] * 0.4, p[:, 1] * 0.4))[:, None], rng.uniform(0, 0.4)


def march(origin: np.ndarray, direction: np.ndarray, objects: list, limit: np.ndarray, steps: int = 56):
    """Follow each ray to the first object. Returns distances and object numbers, -1 for none."""
    if len(direction) > BLOCK:  # small blocks fit in the processor's cache, which is far faster
        parts = [slice(at, at + BLOCK) for at in range(0, len(direction), BLOCK)]
        done = [march(origin[part], direction[part], objects, limit[part], steps) for part in parts]
        return np.concatenate([each[0] for each in done]), np.concatenate([each[1] for each in done])
    reached, hit = limit.copy(), np.full(len(direction), -1)
    for number, each in enumerate(objects):
        enter, leave = span(origin, direction, each)
        leave = np.minimum(leave, reached)
        active = np.flatnonzero(enter < leave)
        travelled = enter[active]
        for _ in range(steps):
            if not len(active):
                break
            gap = each.distance(origin[active] + direction[active] * travelled[:, None])
            close = gap < 0.004
            reached[active[close]], hit[active[close]] = travelled[close], number
            travelled = travelled + gap
            going = ~close & (travelled < leave[active])
            active, travelled = active[going], travelled[going]
    return reached, hit


def span(origin: np.ndarray, direction: np.ndarray, each) -> tuple[np.ndarray, np.ndarray]:
    """Where each ray enters and leaves the spheres around an object. Enter > leave: a miss."""
    enter, leave = np.full(len(direction), np.inf), np.full(len(direction), -np.inf)
    for centre, radius in each.bounds():
        to = centre - origin
        along = np.einsum("ij,ij->i", to, direction)
        inside = radius**2 - np.einsum("ij,ij->i", to, to) + along**2
        half = np.sqrt(np.maximum(inside, 0))
        met = (inside > 0) & (along + half > 0)
        enter = np.where(met, np.minimum(enter, np.maximum(along - half, 0)), enter)
        leave = np.where(met, np.maximum(leave, along + half), leave)
    return enter, leave


@dataclass
class Camera:
    position: np.ndarray
    axes: np.ndarray  # rows: right, down, forward
    zoom: float

    def rays(self) -> np.ndarray:
        ticks = (np.arange(SIZE) + 0.5) / SIZE - 0.5
        x, y = np.meshgrid(ticks, ticks)
        return normalize(np.stack([x, y, np.full_like(x, self.zoom)], -1).reshape(-1, 3) @ self.axes)

    def project(self, p: np.ndarray) -> np.ndarray:
        local = (p - self.position) @ self.axes.T
        return local[:, :2] / local[:, 2:] * self.zoom + 0.5


def random_camera(rng: np.random.Generator) -> Camera:
    zoom = rng.uniform(1.0, 1.7)
    height = zoom / rng.uniform(0.07, 0.17)  # a die is 7 to 17% of the image
    tilt, around, roll = abs(rng.normal(0, 0.33)), rng.uniform(0, 2 * math.pi), rng.uniform(0, 2 * math.pi)
    tilt = min(tilt, 0.85)
    back = np.array([math.sin(tilt) * math.cos(around), math.sin(tilt) * math.sin(around), math.cos(tilt)])
    forward = -back
    side = normalize(np.cross(forward, [math.cos(roll), math.sin(roll), 0.01]))
    return Camera(back * height, np.stack([side, np.cross(forward, side), forward]), zoom)


def scene(rng: np.random.Generator):
    """Dice and other things, without dice that touch each other."""
    count = rng.choice([0, 1, 2, 3], p=[0.05, 0.1, 0.78, 0.07])
    camera = random_camera(rng)
    spread = camera.position[2] / camera.zoom * 0.42
    spots: list[np.ndarray] = []
    while len(spots) < count:
        spot = rng.uniform(-spread, spread, 2)
        if rng.random() < 0.25 and spots:  # nearly touching, which happens a lot
            angle = rng.uniform(0, 2 * math.pi)
            spot = spots[0] + np.array([math.cos(angle), math.sin(angle)]) * rng.uniform(1.42, 1.8)
        if all(np.linalg.norm(spot - other) > 1.42 for other in spots):
            spots.append(spot)
    pair = DICE[rng.integers(len(DICE))]
    radius = rng.uniform(0.04, 0.17)
    dice = []
    for spot in spots:
        body, pips = pair if rng.random() < 0.7 else DICE[rng.integers(len(DICE))]
        shade = rng.uniform(0.85, 1.08, 3)
        dice.append(random_die(rng, spot, np.clip(np.array(body, float) * shade, 0, 250), np.array(pips, float), radius))
    others = []
    if rng.random() < 0.22:
        angle = rng.uniform(0, 2 * math.pi)
        target = np.array([*(rng.uniform(-0.6, 0.6, 2) * spread), 0]) + np.array([math.cos(angle), math.sin(angle), 0]) * rng.uniform(0, spread)
        others.append(random_hand(rng, target, angle))
    if rng.random() < 0.18:
        angle, radius = rng.uniform(0, 2 * math.pi), rng.uniform(1.6, 2.8)
        centre = np.array([math.cos(angle), math.sin(angle), 0]) * spread * rng.uniform(0.7, 1.5)
        others.append(Cup(centre, radius, rng.uniform(2.5, 5.5), rng.integers(15, 235, 3).astype(float)))
    return camera, dice, others


def render(rng: np.random.Generator) -> tuple[Image.Image, str] | None:
    """One image with its labels, or None when a die is half hidden."""
    camera, dice, others = scene(rng)
    objects = [*dice, *others]
    if any((other.distance(die.centre[None]) < 0.75).any() for other in others for die in dice):
        return None  # things would run through each other
    if any(partly_outside(camera, die) for die in dice):
        return None  # found out before the slow part
    direction = camera.rays()
    origin = np.tile(camera.position, (len(direction), 1))
    to_table = -camera.position[2] / np.minimum(direction[:, 2], -1e-3)
    distance, hit = to_table, np.full(len(direction), -1)
    if objects:
        distance, hit = march(origin, direction, objects, to_table)

    labels = []
    for number, die in enumerate(dice):
        text = label(camera, die, number, origin, direction, hit)
        if text is None:
            return None
        labels.append(text)

    colour_of, gloss = table(rng)
    points = origin + direction * distance[:, None]
    colour, normal, shine = colour_of(points), np.tile([0.0, 0.0, 1.0], (len(points), 1)), np.full(len(points), gloss)
    for number, each in enumerate(objects):
        on = np.flatnonzero(hit == number)
        if len(on):
            p, e = points[on], 0.003
            slope = np.stack([each.distance(p + step) - each.distance(p - step) for step in np.eye(3) * e], -1)
            colour[on], normal[on], shine[on] = each.surface(p, normalize(slope))

    # One main light with soft shadows, light from all around, and a reflection of the light.
    lean, angle = rng.uniform(0.1, 1.0), rng.uniform(0, 2 * math.pi)
    light = np.array([math.sin(lean) * math.cos(angle), math.sin(lean) * math.sin(angle), math.cos(lean)])
    ambient, lit = rng.uniform(0.3, 0.75), np.ones(len(points))
    if objects:
        softness, samples = rng.uniform(0.01, 0.14), 4
        for _ in range(samples):
            towards = normalize(light + rng.normal(0, softness, (len(points), 3)))
            _, blocked = march(points + normal * 0.03, towards, objects, np.full(len(points), 14.0), steps=30)
            lit[blocked >= 0] -= 1 / samples
    facing = np.clip(normal @ light, 0, 1) * lit
    halfway = normalize(light - direction)
    sharp = rng.uniform(25, 160)
    glare = np.clip((normal * halfway).sum(-1), 0, 1) ** sharp * lit * shine * rng.uniform(0.3, 1.6)
    tint = np.array([1, rng.uniform(0.86, 1.0), rng.uniform(0.62, 1.05)])
    result = colour / 255 * (ambient * (0.65 + 0.35 * normal[:, 2:]) + (1.15 - ambient) * facing[:, None]) * tint
    result += glare[:, None] * tint
    return photograph(rng, result.reshape(SIZE, SIZE, 3)), "".join(labels)


def top_box(camera: Camera, die: Die) -> tuple[np.ndarray, np.ndarray]:
    reach = 0.5 - die.radius * 0.3
    corners = np.array([[x, y, 0.5] for x in (-reach, reach) for y in (-reach, reach)]) @ die.turn + die.centre
    flat = camera.project(corners)
    return flat.min(0), flat.max(0)


def partly_outside(camera: Camera, die: Die) -> bool:
    low, high = top_box(camera, die)
    return bool((low < 0).any() or (high > 1).any())


def label(camera, die, number, origin, direction, hit) -> str | None:
    """The box around the top face, or None when something hides it."""
    low, high = top_box(camera, die)
    # Count the pixels of the top face that are really seen.
    to_top = (die.centre[2] + 0.5 - camera.position[2]) / direction[:, 2]
    on_top = np.abs((origin + direction * to_top[:, None] - die.centre) @ die.turn.T)[:, :2].max(-1) < 0.5 - die.radius
    seen = ((hit == number) & on_top).sum() / max(1, on_top.sum())
    if seen < 0.9:
        return None
    centre, size = (low + high) / 2, high - low
    return f"{die.face - 1} {centre[0]:.6f} {centre[1]:.6f} {size[0]:.6f} {size[1]:.6f}\n"


def photograph(rng: np.random.Generator, light: np.ndarray) -> Image.Image:
    """What a phone makes of it: exposure, blur, noise and compression."""
    exposure = rng.choice([rng.uniform(0.75, 1.2), rng.uniform(0.25, 0.6)], p=[0.75, 0.25])
    ticks = np.linspace(-1, 1, SIZE)
    corner = 1 - rng.uniform(0, 0.35) * (ticks[None] ** 2 + ticks[:, None] ** 2)[..., None] / 2
    values = np.clip(light * exposure * corner, 0, None)
    values = np.where(values > 0.8, 0.8 + 0.2 * (1 - np.exp(-(values - 0.8) / 0.2)), values)
    image = Image.fromarray((np.clip(values, 0, 1) * 255).astype(np.uint8))
    image = image.filter(ImageFilter.GaussianBlur(rng.uniform(0.3, 1.6)))
    grain = rng.normal(0, rng.uniform(1, 5) + (5 if exposure < 0.6 else 0), (SIZE, SIZE, 3))
    image = Image.fromarray(np.clip(np.asarray(image) + grain, 0, 255).astype(np.uint8))
    file = io.BytesIO()
    image.save(file, "JPEG", quality=int(rng.integers(55, 95)))
    return Image.open(file)


def write(number: int, seed: int, target: Path) -> str:
    rng = np.random.default_rng([seed, number])
    result = None
    while result is None:
        result = render(rng)
    image, text = result
    name = f"synthetic-{number:05d}"
    image.save(target / "images" / f"{name}.jpg", quality="keep")
    (target / "labels" / f"{name}.txt").write_text(text)
    return text


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--count", type=int, default=1500)
    parser.add_argument("--seed", type=int, default=1)
    parser.add_argument("--target", type=Path, default=DATA / "synthetic")
    args = parser.parse_args()
    if args.target.exists():
        if any(entry.name not in ("images", "labels") for entry in args.target.iterdir()):
            raise SystemExit(f"{args.target} holds other files; not overwriting it")
        shutil.rmtree(args.target)
    for part in ("images", "labels"):
        (args.target / part).mkdir(parents=True)
    # Leave some cores free, so the computer stays usable.
    with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) - 4)) as pool:
        texts = list(pool.map(partial(write, seed=args.seed, target=args.target), range(args.count), chunksize=4))
    faces = [int(line[0]) + 1 for text in texts for line in text.splitlines()]
    print(f"{args.count} images in {args.target}")
    print("dice per face:", ", ".join(f"{n}: {faces.count(n)}" for n in range(1, 7)))


if __name__ == "__main__":
    main()
