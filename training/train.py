# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["ultralytics==8.4.254"]
# ///
"""Train the dice model. Only the owner of the project starts this, by hand.

Usage: uv run training/train.py [--batch 8]
       uv run training/train.py --resume training/runs/dice/weights/last.pt
"""

import argparse
import os
import sys
from collections.abc import Mapping
from pathlib import Path

import config


def refusal(stdin_is_terminal: bool, stdout_is_terminal: bool, environment: Mapping[str, str]) -> str | None:
    """Why training may not start here, or None."""
    if any(environment.get(name) for name in ("CI", "GITHUB_ACTIONS", "GITEA_ACTIONS", "GITLAB_CI")):
        return "Training never runs in CI."
    if not (stdin_is_terminal and stdout_is_terminal):
        return "Training only starts from an interactive terminal, by the owner of the project."
    return None


def is_confirmed(answer: str) -> bool:
    return answer.strip() == "TRAIN"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--batch", type=int, choices=(4, 8, 16), default=config.SETTINGS["batch"])
    parser.add_argument("--resume", type=Path, help="the last.pt of a run that was stopped")
    args = parser.parse_args()

    reason = refusal(sys.stdin.isatty(), sys.stdout.isatty(), os.environ)
    if reason:
        raise SystemExit(reason)
    if args.resume and not args.resume.is_file():
        raise SystemExit(f"{args.resume} does not exist")
    images, faces, problems = config.read_dataset(config.DATASET)
    if problems:
        raise SystemExit("The dataset is not ready:\n" + "\n".join(problems[:20]))

    settings = config.SETTINGS | {"batch": args.batch}
    print(config.describe(settings, images, faces))
    print(f"\nThis {'continues ' + str(args.resume) if args.resume else 'starts a new training run'}.")
    if not is_confirmed(input("Type TRAIN to start, or anything else to stop: ")):
        raise SystemExit("Stopped. Nothing was trained.")

    # Keep settings out of the home directory, and send no usage data.
    config.MODELS.mkdir(parents=True, exist_ok=True)
    config.RUNS.mkdir(exist_ok=True)
    os.environ["YOLO_CONFIG_DIR"] = str(config.MODELS)
    os.environ["YOLO_AUTOINSTALL"] = "false"
    from ultralytics import YOLO
    from ultralytics import settings as library_settings

    library_settings.update({"sync": False})
    resume = args.resume.resolve() if args.resume else None
    os.chdir(config.MODELS)  # the library downloads its models to the current folder
    if resume:
        YOLO(resume).train(resume=True, batch=args.batch)
    else:
        YOLO(config.BASE_MODEL).train(
            data=str(config.DATASET / "data.yaml"), project=str(config.RUNS), name="dice", **settings
        )


if __name__ == "__main__":
    main()
