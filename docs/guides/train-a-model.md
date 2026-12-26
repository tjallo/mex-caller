# Train a new model

At the end of this page, the app uses a dice model that you trained. Do this when the app [often reads your dice wrongly](./fix-wrong-calls) and the light and angle are right.

You need the [code](./develop), [uv](https://docs.astral.sh/uv/), an NVIDIA graphics card with 8 GB and 15 GB of free disk space.

## Collect photos

More variety helps more than more photos. Photograph your dice from above, on several tables, by daylight and by lamplight, with all six numbers. The [debug view](../reference/screens#debug-view) saves pictures exactly as the app sees them.

The public datasets, their licences and how to download them are in [`training/DATASETS.md`](https://github.com/tjallo/mex-caller/blob/main/training/DATASETS.md).

## Train

The steps, from preparing the data to starting, stopping and resuming, are in [`training/README.md`](https://github.com/tjallo/mex-caller/blob/main/training/README.md). Training took about 80 minutes on an RTX 2070 Max-Q.

Training only starts after you type `TRAIN` in a terminal. No script or build starts it by itself.

## Test and export

```sh
uv run training/evaluate.py training/runs/dice/weights/best.pt
uv run training/export.py
```

The first command shows how many test dice are read correctly for each number, and draws the mistakes. The second one writes both versions of the model to `apps/web/static/models/`. It stops if they give other answers than the original.

Then write the results in [`training/MODEL.md`](https://github.com/tjallo/mex-caller/blob/main/training/MODEL.md), run `npm run check` and `npm run test:e2e`, and [test it with 100 throws](./acceptance-test).
