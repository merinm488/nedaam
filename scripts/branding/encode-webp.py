"""Lossless web encoding. Fail rather than silently alter any decoded pixels."""
import sys
from PIL import Image

source = Image.open(sys.argv[1]).convert("RGBA")
source.save(sys.argv[2], format="WEBP", lossless=True, quality=100, method=6, exact=True)
encoded = Image.open(sys.argv[2]).convert("RGBA")
if source.size != encoded.size or source.tobytes() != encoded.tobytes():
    raise ValueError("Lossless hero encoding changed image pixels")
