"""The scores decide whether the model is good enough, so they must be strict."""

import sys
import unittest
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import reading as r  # noqa: E402

A, B = (0, 0, 10, 10), (50, 50, 60, 60)


def rows(*items):
    return np.array([[*box, confidence, face - 1] for face, confidence, box in items], float).reshape(-1, 6)


class ReadingTests(unittest.TestCase):
    def test_images_and_labels_land_in_the_same_place(self):
        picture = r.square(Image.new("RGB", (400, 200), "white"), 640)
        self.assertEqual(picture.getpixel((320, 150)), (114, 114, 114))
        self.assertEqual(picture.getpixel((320, 170)), (255, 255, 255))
        ((face, box),) = r.parse_label("4 0.5 0.5 0.1 0.2", 400, 200, 640)
        self.assertEqual(face, 5)
        np.testing.assert_allclose(box, (288, 288, 352, 352))

    def test_input_is_red_green_blue_between_0_and_1(self):
        values = r.to_input(Image.new("RGB", (2, 2), (255, 0, 51)))
        self.assertEqual(values.shape, (1, 3, 2, 2))
        np.testing.assert_allclose(values[0, :, 0, 0], (1, 0, 0.2))

    def test_one_die_gives_one_reading(self):
        found = r.to_readings(rows((6, 0.7, A), (5, 0.9, (1, 0, 11, 10)), (2, 0.1, B)))
        self.assertEqual([(each.face, each.confidence) for each in found], [(5, 0.9)])

    def test_scores(self):
        cases = {
            "right": ([(5, 0.9, A)], True, "5", 0),
            "wrong number": ([(6, 0.9, A)], False, "6", 0),
            "not sure enough": ([(5, 0.5, A)], False, "unsure", 0),
            "not found": ([], False, "missed", 0),
            "found elsewhere": ([(5, 0.9, B)], False, "missed", 1),
            "a die that is not there": ([(5, 0.9, A), (2, 0.9, B)], False, "5", 1),
            "a doubtful extra": ([(5, 0.9, A), (2, 0.4, B)], True, "5", 0),
        }
        for name, (found, good, read, extra) in cases.items():
            with self.subTest(name):
                score = r.Score()
                self.assertEqual(score.add([(5, A)], r.to_readings(rows(*found))), good)
                self.assertEqual(dict(score.confusion), {(5, read): 1})
                self.assertEqual(score.extra, extra)

    def test_the_target_is_98_percent_and_95_per_face(self):
        def score(wrong: dict[int, int]):
            result = r.Score()
            for face in range(1, 7):
                for number in range(100):
                    seen = [] if number < wrong.get(face, 0) else [r.Reading(face, 0.9, A)]
                    result.add([(face, A)], seen)
            return result.passes()

        self.assertTrue(score({1: 5, 2: 5}))
        self.assertFalse(score({1: 6}))
        self.assertFalse(score({1: 5, 2: 5, 3: 3}))


if __name__ == "__main__":
    unittest.main()
