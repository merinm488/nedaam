"""Remove the supplied illustration's flat black matte, preserving opaque art.

Only neutral-black pixels connected to the outside are background. Coloured
artwork cores and enclosed dark details are protected, including brown hair.
A narrow silhouette edge is unmatted to avoid black fringes on light themes.
"""
import json
import sys
from collections import deque
from PIL import Image, ImageFilter

source = Image.open(sys.argv[1]).convert("RGBA")
width, height = source.size
pixels = list(source.getdata())
# A brightness-only key erased dark brown hair and green clothing. The true
# backdrop is neutral black; chromatic shadows are part of the illustration.
colour_mask = Image.frombytes("L", source.size, bytes(
    255 if max(p[:3]) > 10 and max(p[:3]) - min(p[:3]) > 4 else 0 for p in pixels
))
# Close tiny compression/shadow gaps, then inset two pixels to leave only a
# protected interior. Outer antialiasing remains free to blend into the page.
protected = colour_mask.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(11)).tobytes()
dark = bytearray(max(p[:3]) <= 18 and max(p[:3]) - min(p[:3]) <= 4 and not protected[i]
                 for i, p in enumerate(pixels))
seen = bytearray(width * height)
background = bytearray(width * height)
regions = []
for start in range(width * height):
    if not dark[start] or seen[start]:
        continue
    queue = deque([start])
    seen[start] = 1
    component = []
    exterior = False
    while queue:
        p = queue.popleft()
        component.append(p)
        x, y = p % width, p // width
        exterior |= x == 0 or y == 0 or x == width - 1 or y == height - 1
        for neighbour in (p - 1 if x else -1, p + 1 if x < width - 1 else -1,
                          p - width if y else -1, p + width if y < height - 1 else -1):
            if neighbour >= 0 and dark[neighbour] and not seen[neighbour]:
                seen[neighbour] = 1
                queue.append(neighbour)
    if exterior:
        for p in component:
            background[p] = 255
        regions.append({"pixels": len(component), "exterior": exterior})

matte = Image.frombytes("L", source.size, bytes(background))
# Process at most three pixels on either side of the silhouette.
near_background = matte.filter(ImageFilter.MaxFilter(7)).tobytes()
inside_background = matte.filter(ImageFilter.MinFilter(7)).tobytes()
result = list(pixels)
for p, rgba in enumerate(pixels):
    if protected[p]:
        continue
    if inside_background[p]:
        result[p] = (0, 0, 0, 0)
        continue
    if not near_background[p]:
        continue
    x, y = p % width, p // width
    value = max(rgba[:3])
    if background[p] and value <= 3:
        result[p] = (0, 0, 0, 0)
        continue
    # Use a nearby opaque colour with the same hue as the edge. This leaves
    # differently coloured neighbouring objects out of the matte estimate.
    reference = None
    score = float("inf")
    if value:
        direction = [c / value for c in rgba[:3]]
        for dy in range(-5, 6):
            for dx in range(-5, 6):
                xx, yy = x + dx, y + dy
                if not (0 <= xx < width and 0 <= yy < height):
                    continue
                q = yy * width + xx
                if near_background[q] and not protected[q]:
                    continue
                colour = pixels[q][:3]
                peak = max(colour)
                if peak < 12:
                    continue
                candidate = sum((direction[c] - colour[c] / peak) ** 2 for c in range(3)) + .001 * (dx * dx + dy * dy)
                if candidate < score:
                    score, reference = candidate, colour
    if reference is None:
        if background[p]:
            result[p] = (0, 0, 0, 0)
        continue
    alpha = min(1.0, sum(rgba[c] * reference[c] for c in range(3)) / sum(c * c for c in reference))
    if alpha >= .98 and not background[p]:
        continue  # Fully opaque artwork retains its exact original RGB.
    if alpha < .02:
        result[p] = (0, 0, 0, 0)
    else:
        result[p] = tuple(min(255, round(c / alpha)) for c in rgba[:3]) + (min(254, round(alpha * 255)),)

image = Image.new("RGBA", source.size)
image.putdata(result)
image.save(sys.argv[2])
opaque = sum(p[3] == 255 for p in result)
transparent = sum(p[3] == 0 for p in result)
assert transparent > width * height * .45, "The black backdrop was not removed"
assert opaque > width * height * .35, "Too much artwork was removed"
assert all(before == after for before, after in zip(pixels, result) if after[3] == 255), "Opaque artwork changed"
assert all(result[i] == pixels[i] for i in range(len(pixels)) if protected[i]), "Protected artwork lost colour or opacity"
report = {"dimensions": list(source.size), "matteRegions": regions, "transparentPixels": transparent,
          "opaquePixels": opaque, "softEdgePixels": width * height - opaque - transparent,
          "protectedPixels": sum(bool(p) for p in protected), "protectedArtworkUnchanged": True,
          "opaqueArtworkUnchanged": True}
with open(sys.argv[3], "w", encoding="utf-8") as output:
    json.dump(report, output, indent=2)
    output.write("\n")
print(json.dumps(report))
