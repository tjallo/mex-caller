"""Labels must keep pointing at the right die, and doubtful ones must not get through."""

import random
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import convert as c  # noqa: E402

NAMES = ["five", "four", "one", "six", "three", "two"]


class LabelTests(unittest.TestCase):
    def test_classes_are_mapped_by_name(self):
        boxes = c.parse_labels("0 .5 .5 .2 .2\n2 .1 .1 .1 .1\n", NAMES, 100, 200)
        self.assertEqual([box.face for box in boxes], [5, 1])
        self.assertAlmostEqual(boxes[0].y1, 80)

    def test_a_polygon_becomes_its_outer_box(self):
        (box,) = c.parse_labels("1 .1 .2 .3 .1 .4 .5 .2 .6", NAMES, 100, 100)
        self.assertEqual((box.face, round(box.x1), round(box.y1), round(box.x2), round(box.y2)), (4, 10, 10, 40, 60))

    def test_a_repeated_label_counts_once(self):
        self.assertEqual(len(c.parse_labels("0 .5 .5 .2 .2\n0 .5 .5 .2 .2\n", NAMES, 100, 100)), 1)

    def test_doubtful_labels_are_rejected(self):
        cases = {
            "class 6BB": ("0 .5 .5 .2 .2", ["6BB"]),
            "no labels": ("\n", NAMES),
            "box outside the image": ("0 .95 .5 .2 .2", NAMES),
            "box too small": ("0 .5 .5 .01 .2", NAMES),
            "two labels on one die": ("0 .5 .5 .2 .2\n1 .5 .5 .2 .21", NAMES),
            "unreadable label": ("0 .5 .5 .2", NAMES),
        }
        for reason, (text, names) in cases.items():
            with self.subTest(reason), self.assertRaisesRegex(c.Rejected, reason):
                c.parse_labels(text, names, 100, 100)


class CropTests(unittest.TestCase):
    def windows(self, boxes, width=4000, height=3000):
        return c.crop_windows(boxes, width, height, random.Random(1))

    def test_normal_dice_keep_the_whole_photo(self):
        self.assertEqual(self.windows([c.Box(1, 0, 0, 400, 400)]), [(0, 0, 4000, 3000)])

    def test_a_small_die_gets_a_normal_size(self):
        ((left, top, right, bottom),) = self.windows([c.Box(1, 2000, 1500, 2100, 1600)])
        self.assertAlmostEqual(100 / (right - left), c.TARGET_DIE, places=2)
        self.assertAlmostEqual(100 / (bottom - top), c.TARGET_DIE, places=2)

    def test_every_die_is_in_a_crop_and_never_cut(self):
        rng = random.Random(7)
        for _ in range(300):
            boxes = []
            for _ in range(rng.randint(1, 12)):
                x, y, side = rng.uniform(0, 3880), rng.uniform(0, 2880), rng.uniform(60, 120)
                boxes.append(c.Box(1, x, y, x + side, y + side))
            windows = self.windows(boxes)
            covered = set()
            for window in windows:
                left, top, right, bottom = window
                self.assertTrue(0 <= left < right <= 4000 and 0 <= top < bottom <= 3000)
                for box in filter(lambda each: c.touches(each, window), boxes):
                    covered.add(box)
                    self.assertTrue(box.x1 >= left and box.y1 >= top and box.x2 <= right and box.y2 <= bottom)
            self.assertEqual(covered, set(boxes))


class ConvertTests(unittest.TestCase):
    def test_copies_are_dropped_and_location_data_is_removed(self):
        with tempfile.TemporaryDirectory() as directory:
            raw, target = Path(directory) / "raw", Path(directory) / "out"
            images, labels = raw / "set/train/images", raw / "set/train/labels"
            images.mkdir(parents=True)
            labels.mkdir()
            (raw / "set/data.yaml").write_text("names: ['1', '2', '3', '4', '5', '6']")
            exif = Image.Exif()
            exif[274] = 6  # turned a quarter
            exif[271] = "Phone"
            for name, colour in (("a.rf.1", "red"), ("a.rf.2", "blue"), ("b.rf.1", "green"), ("c.rf.1", "white")):
                Image.new("RGB", (400, 300), colour).save(images / f"{name}.jpg", exif=exif)
                (labels / f"{name}.txt").write_text("" if name == "c.rf.1" else "5 .5 .25 .2 .1\n")
            report = c.convert(raw, target, [c.Source("set", original=c.before_hash)])

            self.assertEqual(report.photos["set"], 2)
            self.assertEqual(dict(report.rejected), {("set", "copy"): 1, ("set", "no labels"): 1})
            self.assertEqual(report.faces[6], 2)
            written = sorted((target / "images").iterdir())
            self.assertEqual(len(written), 2)
            with Image.open(written[0]) as image:
                self.assertEqual(image.size, (300, 400))
                self.assertEqual(dict(image.getexif()), {})
            self.assertEqual(
                (target / "labels" / f"{written[0].stem}.txt").read_text(),
                "5 0.500000 0.250000 0.200000 0.100000\n",
            )

    def test_excluded_images_are_left_out(self):
        with tempfile.TemporaryDirectory() as directory:
            raw = Path(directory) / "raw"
            images, labels = raw / "set/train/images", raw / "set/train/labels"
            images.mkdir(parents=True)
            labels.mkdir()
            (raw / "set/data.yaml").write_text("names: ['1', '2', '3', '4', '5', '6']")
            Image.new("RGB", (400, 300)).save(images / "a.jpg")
            (labels / "a.txt").write_text("5 .5 .25 .2 .1\n")
            sources = [c.Source("set", original=c.before_hash)]
            c.convert(raw, Path(directory) / "first", sources)
            (image,) = (Path(directory) / "first/images").iterdir()
            report = c.convert(raw, Path(directory) / "second", sources, {image.stem: "bad"})
            self.assertEqual(list((Path(directory) / "second/images").iterdir()), [])
            self.assertEqual(report.rejected["set", "bad"], 1)


if __name__ == "__main__":
    unittest.main()
