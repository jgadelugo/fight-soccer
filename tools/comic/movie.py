"""Makes films of the frames that tools/comic/capture.js left behind.

python tools/comic/movie.py <folder>     every <folder>/frames/<name>/*.jpg becomes <folder>/<name>.webp
Development only.
"""

import sys
from pathlib import Path

from PIL import Image


def film(folder: Path, out: Path, ms: int = 33) -> None:
    frames = [Image.open(f).convert("RGB") for f in sorted(folder.glob("*.jpg"))]
    if not frames:
        return
    # A shot or a punch rests on its last picture before it starts again.
    still = folder.name.endswith(("shoot", "punch"))
    times = [ms] * (len(frames) - 1) + [700 if still else ms]
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=times, loop=0, quality=82, method=4)
    print(out, len(frames), "frames", out.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    base = Path(sys.argv[1])
    for d in sorted((base / "frames").iterdir()):
        if d.is_dir():
            film(d, base / f"{d.name}.webp")
