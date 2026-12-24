# /// script
# requires-python = ">=3.12"
# dependencies = ["pillow>=12", "numpy>=2"]
# ///
"""Divide the images into train, val and test, and lay them out for training.

Usage: uv run training/split.py
Reads training/data/converted/ and training/data/synthetic/, writes training/data/dataset/.

- Photos of the same scene always stay together.
- The choice is kept in split.csv: a photo never moves once it has been divided. Commit that file.
- Synthetic images are only used for training. val and test hold real photos.
- The owner's photos are divided per table, as written in data/raw/own/scenes.csv.
This never trains anything.
"""

import csv
import hashlib
import os
import shutil
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
SPLIT = HERE / "split.csv"
PARTS = ("train", "val", "test")
SAME_SCENE = 0.90
SHARE = {"test": 0.15, "val": 0.15}


def thumbnail(path: Path) -> np.ndarray:
    with Image.open(path) as image:
        image.draft("RGB", (380, 380))
        small = ImageOps.exif_transpose(image).convert("RGB").resize((24, 24))
    values = np.asarray(small, float).ravel()
    values = values - values.mean()
    return values / max(np.linalg.norm(values), 1e-9)


def group(looks: dict[str, np.ndarray]) -> dict[str, str]:
    """Photos that look alike share a group, also through a third photo."""
    photos = sorted(looks)
    parent = {photo: photo for photo in photos}

    def top(photo: str) -> str:
        while parent[photo] != photo:
            photo = parent[photo]
        return photo

    matrix = np.array([looks[photo] for photo in photos])
    for i, j in zip(*np.nonzero(np.triu(matrix @ matrix.T > SAME_SCENE, 1))):
        a, b = sorted((top(photos[i]), top(photos[j])))
        parent[b] = a
    return {photo: top(photo) for photo in photos}


def divide(groups: dict[str, str], kept: dict[str, str]) -> dict[str, str]:
    """Give every photo of one source a part. Photos in `kept` stay where they are."""
    members = defaultdict(list)
    for photo, name in groups.items():
        members[name].append(photo)
    result = {photo: kept[photo] for photo in groups if photo in kept}
    count = Counter(result.values())
    # A fixed, arbitrary order.
    for name in sorted(members, key=lambda each: hashlib.sha256(each.encode()).hexdigest()):
        photos = members[name]
        known = {result[photo] for photo in photos if photo in result}
        if len(known) > 1:
            raise SystemExit(f"split.csv puts one scene in {sorted(known)}: {photos}")
        part = known.pop() if known else "train"
        if len(photos) <= 0.1 * len(groups) and not any(photo in result for photo in photos):
            for each, share in SHARE.items():
                if count[each] + len(photos) <= share * len(groups):
                    part = each
                    break
        new = [photo for photo in photos if photo not in result]
        result.update(dict.fromkeys(new, part))
        count[part] += len(new)
    return result


def read_table(path: Path, key: str, value: str) -> dict[str, str]:
    if not path.exists():
        return {}
    with path.open(newline="") as file:
        return {row[key]: row[value] for row in csv.DictReader(file)}


def choose(images: list[dict[str, str]], kept: dict[str, str], scenes: dict[str, str]) -> dict[str, str]:
    files = {row["photo"]: (row["source"], row["raw_file"]) for row in images}
    chosen: dict[str, str] = {}
    for source in sorted({source for source, _ in files.values()}):
        photos = [photo for photo, (its_source, _) in files.items() if its_source == source]
        if source == "own":
            for photo in photos:
                name = Path(files[photo][1]).name
                if scenes.get(name) not in PARTS:
                    raise SystemExit(f"scenes.csv has no part for {name}")
                if kept.get(photo, scenes[name]) != scenes[name]:
                    raise SystemExit(f"{name} was in {kept[photo]} before; a photo must never move")
                chosen[photo] = scenes[name]
            continue
        with ThreadPoolExecutor(4) as pool:
            looks = dict(zip(photos, pool.map(lambda each: thumbnail(DATA / "raw" / files[each][1]), photos)))
        chosen |= divide(group(looks), kept)
    return chosen


def turned(label: str) -> str:
    """The label for an image that is turned a quarter to the left."""
    lines = []
    for line in label.splitlines():
        face, x, y, w, h = line.split()
        lines.append(f"{face} {y} {1 - float(x):.6f} {h} {w}\n")
    return "".join(lines)


def add_turned(target: Path, name: str) -> None:
    stem = Path(name).stem
    with Image.open(target / "images/train" / name) as image:
        image.transpose(Image.Transpose.ROTATE_90).save(target / f"images/train/{stem}-turned.jpg", quality=92)
    label = (target / f"labels/train/{stem}.txt").read_text()
    (target / f"labels/train/{stem}-turned.txt").write_text(turned(label))


def lay_out(images: list[dict[str, str]], chosen: dict[str, str], target: Path) -> Counter:
    count: Counter = Counter()
    shutil.rmtree(target, ignore_errors=True)  # only holds what this script made
    for kind in ("images", "labels"):
        for part in PARTS:
            (target / kind / part).mkdir(parents=True)

    def link(folder: Path, name: str, part: str) -> None:
        for kind, file in (("images", name), ("labels", f"{Path(name).stem}.txt")):
            os.link(folder / kind / file, target / kind / part / file)

    for row in images:
        link(DATA / "converted", row["image"], chosen[row["photo"]])
        count[row["source"], chosen[row["photo"]]] += 1
    # Real photos for training count twice: as they are, and turned a quarter.
    real = [row for row in images if chosen[row["photo"]] == "train"]
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(lambda row: add_turned(target, row["image"]), real))
    count.update((row["source"], "train") for row in real)
    for path in sorted((DATA / "synthetic/images").glob("*.jpg")):
        link(DATA / "synthetic", path.name, "train")
        count["synthetic", "train"] += 1
    names = "".join(f"  {face - 1}: '{face}'\n" for face in range(1, 7))
    (target / "data.yaml").write_text(
        f"path: {target}\ntrain: images/train\nval: images/val\ntest: images/test\nnames:\n{names}"
    )
    return count


def main() -> None:
    with (DATA / "converted/manifest.csv").open(newline="") as file:
        images = list(csv.DictReader(file))
    kept = read_table(SPLIT, "photo", "part")
    scenes = read_table(DATA / "raw/own/scenes.csv", "photo", "part")
    chosen = choose(images, kept, scenes)
    with SPLIT.open("w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["photo", "part"])
        writer.writerows(sorted((kept | chosen).items()))
    count = lay_out(images, chosen, DATA / "dataset")
    print(f"{'images':<16}" + "".join(f"{part:>8}" for part in PARTS))
    for source in sorted({source for source, _ in count}):
        print(f"{source:<16}" + "".join(f"{count[source, part]:>8}" for part in PARTS))
    for part in PARTS:
        faces: Counter = Counter()
        for label in (DATA / "dataset/labels" / part).iterdir():
            faces.update(int(line[0]) + 1 for line in label.read_text().splitlines())
        print(f"dice in {part}:", ", ".join(f"{face}: {faces[face]}" for face in range(1, 7)))


if __name__ == "__main__":
    main()
