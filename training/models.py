"""Loads a trained model or an exported one. Both give rows of x1, y1, x2, y2, score, class."""

import os
from pathlib import Path

import config
import numpy as np


def use_library():
    """Ultralytics, with its settings outside the home directory and without sending usage data."""
    config.MODELS.mkdir(parents=True, exist_ok=True)
    os.environ["YOLO_CONFIG_DIR"] = str(config.MODELS)
    os.environ["YOLO_AUTOINSTALL"] = "false"
    import ultralytics

    ultralytics.settings.update({"sync": False})
    return ultralytics.YOLO


class TrainedModel:
    def __init__(self, path: Path, size: int):
        import torch

        self.size = size
        self.torch = torch
        model = use_library()(path)
        if list(model.names.values()) != [str(face) for face in range(1, 7)]:
            raise SystemExit(f"{path} has the wrong classes: {model.names}")
        self.model = model.model.float().eval()
        # The model has two outputs. The export, and so the app, uses the one without duplicates.
        self.model.model[-1].end2end = True

    def run(self, values: np.ndarray) -> np.ndarray:
        with self.torch.inference_mode():
            output = self.model(self.torch.from_numpy(values))
        return (output[0] if isinstance(output, (tuple, list)) else output)[0].numpy()


class ExportedModel:
    def __init__(self, path: Path):
        from ai_edge_litert.interpreter import Interpreter

        self.model = Interpreter(model_path=str(path), num_threads=2)
        self.model.allocate_tensors()
        self.input = self.model.get_input_details()[0]
        self.output = self.model.get_output_details()[0]
        self.size = int(self.input["shape"][2])
        if list(self.input["shape"]) != [1, 3, self.size, self.size]:
            raise SystemExit(f"{path} has an unexpected input: {self.input['shape']}")

    def run(self, values: np.ndarray) -> np.ndarray:
        self.model.set_tensor(self.input["index"], values)
        self.model.invoke()
        return self.model.get_tensor(self.output["index"])[0]


def load_model(path: Path, size: int) -> TrainedModel | ExportedModel:
    return ExportedModel(path) if path.suffix == ".tflite" else TrainedModel(path, size)
