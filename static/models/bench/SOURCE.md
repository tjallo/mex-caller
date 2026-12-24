# Models for the speed test

Pretrained YOLO26n (AGPL-3.0), exported to LiteRT by `training/export_benchmark.py` with
Ultralytics 8.4.254. They recognise everyday objects, not dice, and only serve to measure speed.

`fp32` has 32-bit weights. `w8a32` has 8-bit weights and 32-bit activations. The number is the
input size in pixels.
