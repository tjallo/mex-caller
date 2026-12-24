"""Photos of one scene must stay together, and a photo must never move to another part."""

import sys
import unittest
from collections import Counter
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import split as s  # noqa: E402


def look(*values):
    return np.array(values) / np.linalg.norm(values)


class SplitTests(unittest.TestCase):
    def test_photos_that_look_alike_share_a_group(self):
        groups = s.group({"a": look(1, 0, 0), "b": look(1, 0.4, 0), "c": look(1, 0.95, 0), "d": look(0, 0, 1)})
        self.assertEqual(groups["a"], groups["b"])
        self.assertEqual(groups["b"], groups["c"])  # a and c only match through b
        self.assertNotEqual(groups["a"], groups["d"])

    def test_scenes_stay_together_and_the_shares_are_right(self):
        groups = {f"photo{n}": f"scene{n // 3}" for n in range(300)}
        result = s.divide(groups, {})
        for scene in set(groups.values()):
            self.assertEqual(len({result[photo] for photo in groups if groups[photo] == scene}), 1)
        self.assertEqual(Counter(result.values()), {"train": 210, "val": 45, "test": 45})

    def test_a_large_scene_is_for_training(self):
        self.assertEqual(set(s.divide({f"photo{n}": "one" for n in range(50)}, {}).values()), {"train"})

    def test_a_photo_never_moves(self):
        first = s.divide({f"photo{n}": f"scene{n}" for n in range(60)}, {})
        more = s.divide({f"photo{n}": f"scene{n // 2 * 2}" if n > 59 else f"scene{n}" for n in range(200)}, first)
        self.assertEqual({photo: more[photo] for photo in first}, first)

    def test_a_new_photo_follows_its_scene(self):
        result = s.divide({"old": "x", "new": "x", **{f"p{n}": f"g{n}" for n in range(40)}}, {"old": "test"})
        self.assertEqual(result["new"], "test")

    def test_a_scene_in_two_parts_is_an_error(self):
        with self.assertRaises(SystemExit):
            s.divide({"a": "x", "b": "x"}, {"a": "test", "b": "train"})

    def test_a_turned_label_stays_on_its_die(self):
        # A die near the top right corner goes to the top left when turned to the left.
        self.assertEqual(s.turned("4 0.9 0.2 0.1 0.3\n"), "4 0.2 0.100000 0.3 0.1\n")


if __name__ == "__main__":
    unittest.main()
