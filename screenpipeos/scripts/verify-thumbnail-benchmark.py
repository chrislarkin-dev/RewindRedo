"""Verify benchmark guards with fictional measurements and pressure readings."""
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

runner = runpy.run_path(str(Path(__file__).with_name("benchmark-thumbnails.py")))
compare = runner["compare"]


def sample(mode, n=1):
    return f"{mode} requests 24 JPEG bytes 32 peak RSS bytes {n*1048576} elapsed {n}.0 seconds"


class Checks(unittest.TestCase):
    def test_pairs(self):
        modes = []

        def run(mode):
            modes.append(mode)
            return sample(mode, len(modes))

        result = compare(False, run, lambda _: None)
        self.assertEqual(modes, ["baseline", "bounded"] * 3)
        self.assertEqual(result, {"baseline": (3, 3000), "bounded": (4, 4000)})

    def test_invalid_sample(self):
        for old, new in [("24", "4"), ("32", "33"), ("1.0", "1e999"),
                         ("1.0", "0"), ("1048576", "0"), ("seconds", "ms")]:
            def run(mode):
                line = sample(mode)
                return line.replace(old, new) if mode == "bounded" else line
            with self.subTest(new=new), self.assertRaises(ValueError):
                compare(False, run, lambda _: None)

    def test_pressure_at_each_boundary(self):
        for i in range(12):
            with patch("subprocess.check_output", side_effect=["1"] * i + ["2"]):
                with self.assertRaises(SystemExit):
                    compare(False, sample)

    def test_smoke_pressure(self):
        for reading in ["1", "2", "4", "unknown"]:
            with patch("subprocess.check_output", return_value=reading):
                if reading in ("1", "2"):
                    runner["check_pressure"](True)
                else:
                    with self.assertRaises(SystemExit):
                        runner["check_pressure"](True)


if __name__ == "__main__":
    unittest.main()
