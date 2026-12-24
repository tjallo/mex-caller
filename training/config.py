"""The training settings and the checks on the dataset. Importing this never trains anything."""

from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
DATASET = DATA / "dataset"
MODELS = DATA / "models"  # the pretrained model is downloaded here
RUNS = Path(__file__).resolve().parent / "runs"
BASE_MODEL = "yolo26n.pt"
PARTS = ("train", "val", "test")

SETTINGS = {
    "epochs": 150,
    "patience": 30,  # stop after 30 epochs without progress
    "imgsz": 640,
    "batch": 16,  # use --batch 8 if the GPU runs out of memory
    "workers": 4,
    "device": 0,
    "seed": 0,
    # Pips stay valid when mirrored. No free rotation: it would draw the boxes too large.
    # Dice already lie at every angle, and split.py adds quarter-turned copies.
    "fliplr": 0.5,
    "flipud": 0.5,
    "degrees": 0.0,
    # Coloured dice and dim rooms.
    "hsv_h": 0.3,
    "hsv_s": 0.7,
    "hsv_v": 0.5,
    "scale": 0.5,
    "mosaic": 1.0,
    "close_mosaic": 15,
}


def read_dataset(dataset: Path) -> tuple[dict[str, int], dict[str, Counter], list[str]]:
    """Images and dice per part, and everything that is wrong."""
    images: dict[str, int] = {}
    faces: dict[str, Counter] = {}
    problems: list[str] = []
    if not (dataset / "data.yaml").is_file():
        return images, faces, [f"{dataset} has no data.yaml; run convert.py, synthesize.py and split.py first"]
    for part in PARTS:
        names = {path.stem for path in (dataset / "images" / part).glob("*.jpg")}
        labels = {path.stem: path for path in (dataset / "labels" / part).glob("*.txt")}
        images[part], faces[part] = len(names), Counter()
        if names != set(labels):
            problems.append(f"{part}: {len(names ^ set(labels))} images or labels without their other half")
        for path in labels.values():
            for line in path.read_text().splitlines():
                try:
                    face, *box = line.split()
                    good = face in "012345" and len(box) == 4 and all(0 <= float(value) <= 1 for value in box)
                except ValueError:
                    good = False
                if good:
                    faces[part][int(face) + 1] += 1
                else:
                    problems.append(f"{part}: bad label in {path.name}: {line}")
        for face in range(1, 7):
            if not faces[part][face]:
                problems.append(f"{part}: no dice that show {face}")
        if part != "train" and any(name.startswith("synthetic") for name in names):
            problems.append(f"{part}: holds synthetic images")
    return images, faces, problems


def describe(settings: dict, images: dict[str, int], faces: dict[str, Counter]) -> str:
    lines = [f"dataset     {DATASET}", f"model       {BASE_MODEL} (pretrained)"]
    lines += [f"{name:<11} {value}" for name, value in settings.items()]
    lines += ["", f"{'':<8}{'images':>8}" + "".join(f"{face:>7}" for face in range(1, 7)) + "   <- dice per face"]
    for part in images:
        lines.append(f"{part:<8}{images[part]:>8}" + "".join(f"{faces[part][face]:>7}" for face in range(1, 7)))
    return "\n".join(lines)
