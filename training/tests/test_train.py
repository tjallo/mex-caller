"""Training must refuse to start without the owner. These tests never start train.py itself."""

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import config  # noqa: E402
import train  # noqa: E402


class RefusalTests(unittest.TestCase):
    def test_no_terminal_means_no_training(self):
        for stdin, stdout in ((False, True), (True, False), (False, False)):
            self.assertIn("interactive terminal", train.refusal(stdin, stdout, {}))

    def test_no_training_in_ci(self):
        self.assertIn("CI", train.refusal(True, True, {"CI": "true"}))

    def test_only_the_exact_word_confirms(self):
        self.assertTrue(train.is_confirmed("TRAIN"))
        for answer in ("", "y", "yes", "train", "TRAIN NOW"):
            self.assertFalse(train.is_confirmed(answer))


class DatasetTests(unittest.TestCase):
    def make(self, folder: Path, change=None) -> list[str]:
        for part in config.PARTS:
            for kind in ("images", "labels"):
                (folder / kind / part).mkdir(parents=True)
            (folder / "images" / part / "a.jpg").touch()
            (folder / "labels" / part / "a.txt").write_text("".join(f"{n} .5 .5 .1 .1\n" for n in range(6)))
        (folder / "data.yaml").touch()
        if change:
            change(folder)
        return config.read_dataset(folder)[2]

    def test_problems_are_found(self):
        cases = {
            "": None,
            "other half": lambda d: (d / "images/val/b.jpg").touch(),
            "bad label": lambda d: (d / "labels/train/a.txt").write_text("7 .5 .5 .1 .1\n"),
            "no dice that show 6": lambda d: (d / "labels/test/a.txt").write_text("0 .5 .5 .1 .1\n"),
            "synthetic": lambda d: [(d / k / "val/a.x").with_suffix(e).rename(d / k / f"val/synthetic{e}")
                                    for k, e in (("images", ".jpg"), ("labels", ".txt"))],
            "data.yaml": lambda d: (d / "data.yaml").unlink(),
        }
        for expected, change in cases.items():
            with self.subTest(expected), tempfile.TemporaryDirectory() as directory:
                problems = self.make(Path(directory), change)
                self.assertEqual(bool(problems), bool(expected))
                self.assertIn(expected, " ".join(problems))


if __name__ == "__main__":
    unittest.main()
