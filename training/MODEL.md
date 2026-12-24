# Model card: dice model 1

Reads the top face of six-sided dice with pips. The original is `weights/dice-1.pt`.
Status: approved by the owner on 2026-12-24 for the live test, although it misses the target on the 4.

|                |                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Type           | YOLO26n, started from the pretrained model, Ultralytics 8.4.254 (AGPL-3.0)                            |
| Trained        | 2026-12-24 by the owner; 118 epochs, stopped by itself; the best was epoch 88                         |
| Settings       | [config.py](config.py), batch 16                                                                      |
| Training data  | 2,632 images: 1,500 synthetic and 566 real ones that each count twice, see [DATASETS.md](DATASETS.md) |
| Exported sizes | 640 px for the GPU, 416 px for the CPU, about 10 MB each                                              |

## Results

The exported models on 112 test photos with 164 dice. A reading counts from 60% certainty, as in the app.

| Shows   | 640 px                 | 416 px                 |
| ------- | ---------------------- | ---------------------- |
| 1       | 29 of 29               | 28 of 29               |
| 2       | 21 of 22               | 20 of 22               |
| 3       | 27 of 27               | 27 of 27               |
| 4       | 31 of 33 (93.9%)       | 31 of 33 (93.9%)       |
| 5       | 25 of 25               | 25 of 25               |
| 6       | 28 of 28               | 28 of 28               |
| **All** | **161 of 164 (98.2%)** | **159 of 164 (97.0%)** |

The target is 98% of all dice and 95% for every number. The 640 px model misses it on the 4, the
416 px model on the total, the 2 and the 4. Neither read a wrong number with certainty: every mistake
was "unsure" or "missed".

The owner's cream dice on a table that is not in the training photos: 40 of 40, at both sizes.

## Known weak spots

- **Seen from a low angle.** Most of the owner's validation photos were taken from low. There, only 22
  of 38 dice were read. Side faces are then sometimes read as a die.
- Small red dice with yellow pips, and dice that are out of focus.
- Untested: lamp light in the evening, and dice types that are not in the photos.
- The test is small. With 161 of 164 right, the real share is likely between 95% and 99%.
