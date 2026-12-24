"""The labels must point at the top faces, and every face must come up as often."""

import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import synthesize as s  # noqa: E402


def a_die(rng, xy=(0.0, 0.0)):
    return s.random_die(rng, np.array(xy), np.full(3, 200.0), np.zeros(3), 0.1)


class SynthesizeTests(unittest.TestCase):
    def test_faces_are_fair_and_opposite_sides_add_up_to_seven(self):
        rng = np.random.default_rng(1)
        dice = [a_die(rng) for _ in range(6000)]
        for face in range(1, 7):
            self.assertAlmostEqual(sum(die.face == face for die in dice) / 1000, 1, delta=0.12)
        for die in dice[:50]:
            self.assertEqual(die.sides[2, 1], die.face)
            self.assertTrue(all(die.sides[axis, 1] + die.sides[axis, -1] == 7 for axis in range(3)))

    def test_rays_find_the_first_object(self):
        rng = np.random.default_rng(2)
        near, far = a_die(rng), a_die(rng)
        near.turn = far.turn = np.eye(3)
        near.centre = np.array([0, 0, 3.0])
        origin = np.array([[0, 0, 10.0], [5, 0, 10.0]])
        distance, hit = s.march(origin, np.array([[0, 0, -1.0]] * 2), [far, near], np.full(2, 10.0))
        self.assertEqual(hit.tolist(), [1, -1])
        np.testing.assert_allclose(distance, [6.5, 10], atol=0.01)

    def test_spheres_contain_the_whole_object(self):
        rng = np.random.default_rng(3)
        for each in (a_die(rng), s.random_hand(rng, np.zeros(3), 1.0), s.Cup(np.zeros(3), 2, 4, np.zeros(3))):
            points = rng.uniform(-16, 16, (200_000, 3))
            points = points[each.distance(points) < 0]
            covered = np.zeros(len(points), bool)
            for centre, radius in each.bounds():
                covered |= np.linalg.norm(points - centre, axis=-1) < radius
            self.assertGreater(len(points), 0)
            self.assertTrue(covered.all())

    def test_the_label_covers_the_seen_top_face(self):
        for seed in range(40):
            rng = np.random.default_rng(seed)
            camera, die = s.random_camera(rng), a_die(rng, rng.uniform(-1, 1, 2))
            direction = camera.rays()
            origin = np.tile(camera.position, (len(direction), 1))
            limit = -camera.position[2] / direction[:, 2]
            distance, hit = s.march(origin, direction, [die], limit)
            height = (origin + direction * distance[:, None])[:, 2]
            rows, columns = np.divmod(np.flatnonzero((hit == 0) & (height > 0.985)), s.SIZE)
            face, x, y, w, h = map(float, s.label(camera, die, 0, origin, direction, hit).split())
            self.assertEqual(face, die.face - 1)
            seen = np.array([columns.min(), columns.max() + 1, rows.min(), rows.max() + 1]) / s.SIZE
            np.testing.assert_allclose([x - w / 2, x + w / 2, y - h / 2, y + h / 2], seen, atol=0.012)


if __name__ == "__main__":
    unittest.main()
