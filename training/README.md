# Training the dice model

Only the owner starts training. The agent prepares the data and the settings, and stops there.

You need [uv](https://docs.astral.sh/uv/) (on CachyOS: `sudo pacman -S uv`), an NVIDIA GPU with 8 GB, and about 15 GB of free disk space. Run everything from the root of the repository.

## 1. Make the dataset

Skip this if `training/data/dataset/` is already there. The sources are listed in [DATASETS.md](DATASETS.md).

```sh
uv run training/convert.py      # merge the photos
uv run training/synthesize.py   # render the synthetic images, about 15 minutes
uv run training/split.py        # divide them into train, val and test
```

## 2. Check that everything is ready

```sh
uv run training/preflight.py
```

It checks the GPU, disk space, images and labels, and prints the settings. It doesn't train. Only go on if it ends with `READY`.

## 3. Start

Plug in the laptop, switch off automatic sleep, and close games and other programs that use the GPU.

```sh
uv run training/train.py
```

Read the summary and type `TRAIN`. The first epoch shows how long one takes. There are at most 150, and training stops by itself after 30 epochs without progress.

## Stop and resume

Press `Ctrl+C` to stop. After every epoch the state is saved, so at most one epoch is lost. To go on:

```sh
uv run training/train.py --resume training/runs/dice/weights/last.pt
```

A second new run goes to `training/runs/dice2/`, and so on.

## What good progress looks like

Each epoch prints one line of results on the validation photos:

- `mAP50` should climb quickly in the first 20 epochs and end above 0.95.
- `box_loss` and `cls_loss` should go down. They jump when the last 15 epochs begin, because the images are then no longer combined. That is normal.
- Stop and report it if `mAP50` is still below 0.5 after 30 epochs, or if a loss shows `nan`.

`training/runs/dice/results.png` shows the same as a graph once training has finished.

## When something goes wrong

| Problem                                | What to do                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| `CUDA out of memory`                   | Close other programs. If it happens again, start with `--batch 8`, then `--batch 4` |
| The computer runs out of normal memory | Set `workers` to 2 in `config.py`                                                   |
| `PyTorch finds no GPU`                 | Run `nvidia-smi`. If that fails too, restart the laptop                             |
| The laptop gets very hot               | It slows itself down, which is safe. Put it on a hard surface                       |

## When it has finished

The result is `training/runs/dice/weights/best.pt`. Report the last lines that were printed, and leave the folder where it is. The agent then tests the model on photos it has never seen.
