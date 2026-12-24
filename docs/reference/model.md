# Dice model

The model reads the top of ordinary six-sided dice with pips. It is a small neural network, YOLO26n, trained further on dice.

## How well it reads

Tested on 112 photos with 164 dice that were not used for training:

| Version           | Used with     | Read correctly         |
| ----------------- | ------------- | ---------------------- |
| `dice-640.tflite` | Graphics chip | **161 of 164 (98.2%)** |
| `dice-416.tflite` | Processor     | **159 of 164 (97.0%)** |

In all remaining cases the model was [not sure](../how-it-works#when-it-is-not-sure) or saw no die. In this test it never read a wrong number with certainty.

The target is 98% of all dice and 95% for every number. **It is not met yet:** the 4 is at 93.9%, 31 of 33. The test is also small. The real share is likely between 95% and 99%.

The results for each number are in the [model card](https://github.com/tjallo/mex-caller/blob/main/training/MODEL.md).

## Known weak spots

- **A low camera angle.** Then it read only 22 of 38 dice.
- Small red dice with yellow pips.
- Pictures that are out of focus.
- Lamplight in the evening has not been tested.

[Set up the phone](../guides/set-up-the-phone) helps to avoid these.

## Training data

2,632 images: 1,500 rendered ones, and 566 real photos that each count twice, once turned by a quarter. The photos come from public datasets and from the maker. The sources, authors and licences are in [`training/DATASETS.md`](https://github.com/tjallo/mex-caller/blob/main/training/DATASETS.md).

## Licence

The model is based on [Ultralytics YOLO26](https://docs.ultralytics.com/models/yolo26/) and has the same licence as the app, AGPL-3.0.
