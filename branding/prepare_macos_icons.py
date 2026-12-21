import importlib.util
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parent / "KaiporBot-Icons-Dual-Theme"
REPO = ROOT.parent.parent
RENDERER_PATH = ROOT / "render_icons.py"
SYMBOL_SCALE = 0.92
MACOS_ICON_FRAME_SCALE = 0.875
MACOS_ICON_CORNER_RADIUS = 0.26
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


def load_renderer():
    renderer_spec = importlib.util.spec_from_file_location("kaiporbot_icon_renderer", RENDERER_PATH)
    if renderer_spec is None or renderer_spec.loader is None:
        raise RuntimeError(f"Unable to load icon renderer: {RENDERER_PATH}")
    renderer = importlib.util.module_from_spec(renderer_spec)
    renderer_spec.loader.exec_module(renderer)
    return renderer


def apply_macos_icon_frame(master: Image.Image) -> Image.Image:
    if master.width != master.height:
        raise ValueError("macOS app icons must use a square canvas")
    frame_size = round(master.width * MACOS_ICON_FRAME_SCALE)
    inset = (master.width - frame_size) // 2
    frame = master.resize((frame_size, frame_size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (frame_size, frame_size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, frame_size - 1, frame_size - 1),
        radius=round(frame_size * MACOS_ICON_CORNER_RADIUS),
        fill=255,
    )
    frame.putalpha(mask)
    result = Image.new("RGBA", master.size, (0, 0, 0, 0))
    result.alpha_composite(frame, (inset, inset))
    return result


def render_theme(theme: str, render_icon) -> None:
    theme_root = ROOT / theme
    master = render_icon(1024, theme=theme, symbol_scale=SYMBOL_SCALE)
    iconset = theme_root / "macos/KaiporBot-Desktop.iconset"
    iconset.mkdir(parents=True, exist_ok=True)
    for filename, size in ICON_SIZES.items():
        icon = apply_macos_icon_frame(master.resize((size, size), Image.Resampling.LANCZOS))
        icon.save(iconset / filename, format="PNG", optimize=True)

    icon_path = theme_root / "macos/KaiporBot-Desktop.icns"
    subprocess.run(["iconutil", "-c", "icns", "-o", str(icon_path), str(iconset)], check=True)

    resource = REPO / f"electron/resources/kaiporbot-app-icon-macos-{theme}.png"
    runtime_icon = apply_macos_icon_frame(master.resize((512, 512), Image.Resampling.LANCZOS))
    runtime_icon.save(resource, format="PNG", optimize=True)


def main() -> None:
    render_icon = load_renderer().render_icon
    for theme in ("light", "dark"):
        render_theme(theme, render_icon)


if __name__ == "__main__":
    main()
