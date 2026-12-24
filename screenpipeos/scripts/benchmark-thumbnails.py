"""Run isolated synthetic thumbnail comparisons. No app, engine or history access."""
import argparse
import math
import os
from pathlib import Path
import re
from statistics import median
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
NATIVE = ROOT / "screenpipeos/native"


def check_pressure(smoke):
    value = subprocess.check_output(
        ["/usr/sbin/sysctl", "-n", "kern.memorystatus_vm_pressure_level"], text=True
    ).strip()
    if value != "1" and not (smoke and value == "2"):
        raise SystemExit("Deferred due to memory pressure. No comparison reported.")


def compare(smoke, run, check=check_pressure):
    samples = {"baseline": [], "bounded": []}
    expected = 4 if smoke else 24
    size = None
    for mode in ("baseline", "bounded") * 3:
        check(smoke)
        line = run(mode).strip()
        check(smoke)
        match = re.fullmatch(
            rf"{mode} requests {expected} JPEG bytes (\d+) peak RSS bytes (\d+) elapsed ([0-9.e+-]+) seconds",
            line,
        )
        if not match:
            raise ValueError("Unexpected benchmark output")
        length, rss, elapsed = int(match[1]), int(match[2]), float(match[3])
        if not math.isfinite(elapsed * 1000) or min(length, rss, elapsed) <= 0 or size not in (None, length):
            raise ValueError("Invalid or inconsistent fixture measurements")
        size = length
        samples[mode].append((rss, elapsed))
    results = {}
    for mode, rows in samples.items():
        rss, seconds = zip(*rows)
        results[mode] = (median(rss) / 2**20, median(seconds) * 1000)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--smoke", action="store_true")
    smoke = parser.parse_args().smoke
    check_pressure(smoke)
    env = dict(os.environ, RR_THUMB_SMOKE="1" if smoke else "0")
    with tempfile.TemporaryDirectory() as folder:
        probe = Path(folder) / "probe"
        subprocess.run(["nice", "-n", "15", "swiftc", "-O", "-parse-as-library",
                        "-module-cache-path", NATIVE / ".build/ModuleCache",
                        NATIVE / "Sources/SearchHighlights.swift", NATIVE / "VerifyThumbnailMemory.swift",
                        "-o", probe], check=True, timeout=120)
        results = compare(smoke, lambda mode: subprocess.check_output(
            ["nice", "-n", "15", probe, mode], env=env, text=True, timeout=30))
    if smoke:
        print("PASS six smoke processes. No performance conclusions.")
    else:
        for mode, (rss, ms) in results.items():
            print(f"{mode} median peak RSS {rss:.2f} MiB, median elapsed {ms:.2f} ms")


if __name__ == "__main__":
    main()
