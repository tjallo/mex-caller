"""Generate the placeholder English sound pack with Kokoro-82M, fully offline.

Usage: python make_placeholder_pack.py MODEL.onnx VOICES.bin OUTPUT_DIR
Needs: pip install kokoro-onnx soundfile, and ffmpeg with librubberband.
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

VOICE = "am_fenrir"

CALLS = {
    "21": "Twenty-one!",  # the mex; placeholder until real recordings (M7)
    "31": "Thirty-one!",
    "32": "Thirty-two!",
    "41": "Forty-one!",
    "42": "Forty-two!",
    "43": "Forty-three!",
    "51": "Fifty-one!",
    "52": "Fifty-two!",
    "53": "Fifty-three!",
    "54": "Fifty-four!",
    "61": "Sixty-one!",
    "62": "Sixty-two!",
    "63": "Sixty-three!",
    "64": "Sixty-four!",
    "65": "Sixty-five!",
    "100": "One hundred!",
    "200": "Two hundred!",
    "300": "Three hundred!",
    "400": "Four hundred!",
    "500": "Five hundred!",
    "600": "Six hundred!",
}

# speed, pitch ratio, target loudness (dBFS RMS), extra ffmpeg filter
NORMAL = (0.92, 1.08, -13.0, "")
MEX = (0.85, 1.14, -9.0, "")


def trim(samples, rate):
    loud = np.flatnonzero(np.abs(samples) > 0.02 * np.abs(samples).max())
    pad = int(rate * 0.02)
    return samples[max(loud[0] - pad // 2, 0) : loud[-1] + pad * 3]


def drive(samples, target_db):
    """Raise the loudness with soft clipping until the RMS reaches the target."""
    samples = samples / np.abs(samples).max()
    low, high = 0.1, 40.0
    for _ in range(40):
        gain = (low + high) / 2
        out = 0.95 * np.tanh(gain * samples)
        if 20 * np.log10(np.sqrt(np.mean(out**2))) < target_db:
            low = gain
        else:
            high = gain
    return out


def main():
    model, voices, out_dir = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)
    kokoro = Kokoro(model, voices)

    with tempfile.TemporaryDirectory() as tmp:
        for key, text in CALLS.items():
            speed, pitch, target, extra = MEX if key == "21" else NORMAL
            samples, rate = kokoro.create(text, voice=VOICE, speed=speed, lang="en-us")
            raw, shaped, final = (Path(tmp) / f"{name}.wav" for name in ("raw", "shaped", "final"))
            sf.write(raw, trim(samples, rate), rate)
            filters = f"rubberband=pitch={pitch},acompressor=threshold=0.1:ratio=4{extra}"
            ffmpeg = ["ffmpeg", "-y", "-loglevel", "error"]
            subprocess.run([*ffmpeg, "-i", raw, "-af", filters, shaped], check=True)
            samples, rate = sf.read(shaped)
            sf.write(final, drive(samples, target), rate)
            mp3 = out_dir / f"{key}-a.mp3"
            subprocess.run(
                [*ffmpeg, "-i", final, "-ac", "1", "-b:a", "96k", "-map_metadata", "-1", mp3],
                check=True,
            )

    manifest = {
        "id": "en-placeholder",
        "name": "English (placeholder)",
        "language": "en",
        "license": "CC0-1.0",
        "calls": {key: [f"{key}-a.mp3"] for key in CALLS},
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
