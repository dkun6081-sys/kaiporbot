from pathlib import Path
import subprocess
import tempfile

from PIL import Image, ImageChops, ImageDraw


ROOT = Path(__file__).resolve().parent / "KaiporBot-Icons-Dual-Theme"
REPO = ROOT.parent.parent
ICON_SIZES = {
    "icon_16x16.png": 16,
    "icon_16x16@2x.png": 32,
    "icon_32x32.png": 32,
    "icon_32x32@2x.png": 64,
    "icon_128x128.png": 128,
    "icon_128x128@2x.png": 256,
    "icon_256x256.png": 256,
    "icon_256x256@2x.png": 512,
    "icon_512x512.png": 512,
    "icon_512x512@2x.png": 1024,
}
CORNER_RADIUS = 0.2237
SUPERSAMPLE = 4


def rounded_icon(source: Image.Image, size: int) -> Image.Image:
    working_size = size * SUPERSAMPLE
    image = source.convert("RGBA").resize((working_size, working_size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (working_size, working_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, working_size - 1, working_size - 1),
        radius=round(working_size * CORNER_RADIUS),
        fill=255,
    )
    image.putalpha(ImageChops.multiply(image.getchannel("A"), mask))
    return image.resize((size, size), Image.Resampling.LANCZOS)


def render_theme(theme: str) -> None:
    theme_root = ROOT / theme
    master_path = theme_root / "png/KaiporBot-AppIcon-1024.png"
    with Image.open(master_path) as opened:
        master = opened.copy()

    iconset = theme_root / "macos/KaiporBot-Rounded.iconset"
    iconset.mkdir(parents=True, exist_ok=True)
    for filename, size in ICON_SIZES.items():
        rounded_icon(master, size).save(iconset / filename, format="PNG", optimize=True)

    icon_path = theme_root / "macos/KaiporBot-Rounded.icns"
    subprocess.run(["iconutil", "-c", "icns", "-o", str(icon_path), str(iconset)], check=True)

    resource = REPO / f"electron/resources/kaiporbot-app-icon-{theme}.png"
    rounded_icon(master, 512).save(resource, format="PNG", optimize=True)


def main() -> None:
    for theme in ("light", "dark"):
        render_theme(theme)


if __name__ == "__main__":
    main()
