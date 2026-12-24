# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["ultralytics==8.4.254"]
# ///
"""Check that everything is ready for training, and print the exact settings. This never trains.

Usage: uv run training/preflight.py
"""

import os
import shutil
import sys

import config

MIN_FREE_GB = 10
MIN_GPU_GB = 7


def check_gpu() -> tuple[str, list[str]]:
    import torch

    if not torch.cuda.is_available():
        return "none", ["PyTorch finds no GPU; check the NVIDIA driver with nvidia-smi"]
    gpu = torch.cuda.get_device_properties(0)
    free, total = (value / 1024**3 for value in torch.cuda.mem_get_info())
    problems = []
    if total < MIN_GPU_GB:
        problems.append(f"the GPU has {total:.1f} GB, at least {MIN_GPU_GB} is needed")
    elif free < MIN_GPU_GB - 1:
        problems.append(f"only {free:.1f} GB of GPU memory is free; close other programs that use it")
    values = torch.rand(512, 512, device="cuda")
    if not torch.isfinite(values @ values).all():
        problems.append("a small sum on the GPU went wrong")
    return f"{gpu.name}, {free:.1f} of {total:.1f} GB free, PyTorch {torch.__version__}", problems


def check_model() -> tuple[str, list[str]]:
    """Fetch the pretrained model and load it, so training doesn't stop on that."""
    config.MODELS.mkdir(parents=True, exist_ok=True)
    os.environ["YOLO_CONFIG_DIR"] = str(config.MODELS)
    os.environ["YOLO_AUTOINSTALL"] = "false"
    os.chdir(config.MODELS)
    from ultralytics import YOLO, settings

    settings.update({"sync": False})
    model = YOLO(config.BASE_MODEL)
    return f"{config.BASE_MODEL}, {sum(each.numel() for each in model.parameters()):,} values", []


def main() -> None:
    images, faces, problems = config.read_dataset(config.DATASET)
    gpu, gpu_problems = check_gpu()
    model, model_problems = check_model()
    free = shutil.disk_usage(config.DATA).free / 1024**3
    problems += gpu_problems + model_problems
    if free < MIN_FREE_GB:
        problems.append(f"only {free:.0f} GB of disk space is free, {MIN_FREE_GB} is needed")
    print(config.describe(config.SETTINGS, images, faces))
    print(f"\nGPU         {gpu}\nloaded      {model}\ndisk        {free:.0f} GB free\n")
    if problems:
        print("NOT READY:")
        print("\n".join(f"- {problem}" for problem in problems[:20]))
        sys.exit(1)
    print("READY. The owner can start training with: uv run training/train.py")


if __name__ == "__main__":
    main()
