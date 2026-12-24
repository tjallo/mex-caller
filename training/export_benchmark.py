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
"""Export the pretrained YOLO26n for the browser speed test (M2). Export only: this never trains.

Usage: uv run training/export_benchmark.py
Writes static/models/bench/. Takes a few minutes and needs about 4 GB of disk for its packages.
"""

import os
import shutil
import tempfile
from pathlib import Path

TARGET = Path(__file__).resolve().parents[1] / "static/models/bench"
SIZES = (320, 416, 640)
PRECISIONS = {"fp32": None, "w8a32": "w8a32"}


def main() -> None:
    with tempfile.TemporaryDirectory() as directory:
        # Keep settings and downloads out of the home directory, and send no usage data.
        os.environ["YOLO_CONFIG_DIR"] = directory
        os.environ["YOLO_AUTOINSTALL"] = "false"
        from ultralytics import YOLO, settings

        settings.update({"sync": False})
        os.chdir(directory)
        TARGET.mkdir(parents=True, exist_ok=True)
        for size in SIZES:
            for name, quantize in PRECISIONS.items():
                # nms=False keeps the NMS-free head: rows of x1, y1, x2, y2, score, class in pixels.
                exported = YOLO("yolo26n.pt").export(
                    format="litert", imgsz=size, quantize=quantize, nms=False, max_det=300
                )
                shutil.copyfile(exported, TARGET / f"yolo26n-{size}-{name}.tflite")


if __name__ == "__main__":
    main()
