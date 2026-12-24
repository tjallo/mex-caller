# Dice model

Reads the top face of a die. `dice-640.tflite` runs on the GPU and `dice-416.tflite` on the CPU.
`dice.json` lists the number that each class stands for, in order.

Trained for this project on top of YOLO26n (AGPL-3.0), so it has the same licence. Results and known
weak spots are in `training/MODEL.md` in the repository, the original in `training/weights/`.
