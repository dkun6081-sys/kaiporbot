import argparse
from math import ceil
from pathlib import Path
import json
import struct

from PIL import Image, ImageChops, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parent
VIEWBOX = 1024
BACKGROUND = (5, 9, 17)
OUTER = [(497, 164), (527, 164), (810, 816), (676, 816), (512, 455), (348, 816), (214, 816)]
INNER = [(512, 420), (407, 660), (617, 660)]
BEAM = [(346, 638), (678, 638), (696, 654), (678, 674), (346, 674), (328, 654)]


def scaled(points, factor, symbol_scale):
    return [
        (
            round((512 + (x - 512) * symbol_scale) * factor),
            round((512 + (y - 512) * symbol_scale) * factor),
        )
        for x, y in points
    ]


def make_mask(size, factor, symbol_scale, outer=OUTER, inner=INNER):
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon(scaled(outer, factor, symbol_scale), fill=255)
    if inner:
        draw.polygon(scaled(inner, factor, symbol_scale), fill=0)
    return mask


def polygon_mask(size, factor, symbol_scale, points):
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).polygon(scaled(points, factor, symbol_scale), fill=255)
    return mask


def lerp_color(first, second, amount):
    return tuple(round(a + (b - a) * amount) for a, b in zip(first, second))


def color_at(stops, amount):
    for index in range(1, len(stops)):
        right_position, right_color = stops[index]
        if amount <= right_position:
            left_position, left_color = stops[index - 1]
            span = max(right_position - left_position, 1e-6)
            return lerp_color(left_color, right_color, (amount - left_position) / span)
    return stops[-1][1]


def gradient(size, vertical_stops, horizontal_stops=None):
    vertical = Image.new("RGB", (size, size))
    vertical_draw = ImageDraw.Draw(vertical)
    for y in range(size):
        vertical_draw.line((0, y, size, y), fill=color_at(vertical_stops, y / max(size - 1, 1)))
    if horizontal_stops is None:
        return vertical
    horizontal = Image.new("RGB", (size, size))
    horizontal_draw = ImageDraw.Draw(horizontal)
    for x in range(size):
        horizontal_draw.line((x, 0, x, size), fill=color_at(horizontal_stops, x / max(size - 1, 1)))
    return Image.blend(vertical, horizontal, 0.24)


def tinted(mask, color, opacity=255):
    alpha = mask if opacity == 255 else mask.point(lambda value: value * opacity // 255)
    layer = Image.new("RGBA", mask.size, (*color, 0))
    layer.putalpha(alpha)
    return layer


def shifted(mask, dx, dy):
    return ImageChops.offset(mask, dx, dy)


def add_background(size):
    background = Image.new("RGBA", (size, size), (*BACKGROUND, 255))
    glows = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glows)
    draw.ellipse((size * 0.16, size * 0.15, size * 0.84, size * 0.94), fill=(16, 76, 116, 178))
    draw.ellipse((size * 0.29, size * 0.08, size * 0.71, size * 0.62), fill=(44, 99, 145, 84))
    glows = glows.filter(ImageFilter.GaussianBlur(size * 0.11))
    background.alpha_composite(glows)
    return background


def add_light_background(size):
    background = gradient(
        size,
        [(0, (253, 254, 255)), (0.52, (245, 248, 251)), (1, (232, 239, 246))],
        [(0, (250, 252, 254)), (1, (237, 243, 249))],
    ).convert("RGBA")
    glows = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(glows)
    draw.ellipse((size * 0.14, size * 0.10, size * 0.86, size * 0.92), fill=(255, 255, 255, 104))
    draw.ellipse((size * 0.34, size * 0.55, size * 0.88, size * 1.08), fill=(60, 169, 190, 18))
    glows = glows.filter(ImageFilter.GaussianBlur(size * 0.12))
    background.alpha_composite(glows)
    return background


def draw_light_logo(size, transparent=False, monochrome=False, symbol_scale=1.04):
    supersample = max(2, min(6, ceil(256 / size)))
    canvas_size = size * supersample
    factor = canvas_size / VIEWBOX
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    body_mask = make_mask(canvas_size, factor, symbol_scale)
    beam_mask = polygon_mask(canvas_size, factor, symbol_scale, BEAM)

    shadow = shifted(body_mask, round(7 * factor), round(12 * factor)).filter(
        ImageFilter.GaussianBlur(round(18 * factor))
    )
    canvas.alpha_composite(tinted(shadow, (50, 72, 92), 88))

    if monochrome:
        mono_mask = ImageChops.lighter(body_mask, beam_mask)
        canvas.alpha_composite(tinted(shifted(mono_mask, round(5 * factor), round(7 * factor)), (180, 193, 205), 255))
        canvas.alpha_composite(tinted(mono_mask, (22, 38, 53), 255))
    else:
        for dx, dy, color in ((20, 24, (21, 39, 55)), (11, 14, (41, 62, 80)), (5, 7, (85, 107, 125))):
            canvas.alpha_composite(tinted(shifted(body_mask, round(dx * factor), round(dy * factor)), color))

        left_plane = [(497, 164), (512, 164), (512, 455), (348, 816), (214, 816)]
        right_plane = [(512, 164), (527, 164), (810, 816), (676, 816), (512, 455)]
        left_mask = ImageChops.multiply(polygon_mask(canvas_size, factor, symbol_scale, left_plane), body_mask)
        right_mask = ImageChops.multiply(polygon_mask(canvas_size, factor, symbol_scale, right_plane), body_mask)
        left_face = gradient(
            canvas_size,
            [(0, (112, 132, 150)), (0.48, (69, 89, 107)), (1, (30, 47, 64))],
            [(0, (43, 62, 80)), (1, (91, 111, 128))],
        ).convert("RGBA")
        left_face.putalpha(left_mask)
        canvas.alpha_composite(left_face)
        right_face = gradient(
            canvas_size,
            [(0, (37, 55, 72)), (0.46, (45, 64, 81)), (1, (91, 111, 128))],
            [(0, (30, 48, 65)), (1, (76, 97, 114))],
        ).convert("RGBA")
        right_face.putalpha(right_mask)
        canvas.alpha_composite(right_face)

        bevel = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        bevel_draw = ImageDraw.Draw(bevel)
        bevel_draw.line(scaled([(498, 175), (228, 790)], factor, symbol_scale), fill=(240, 248, 255, 205), width=max(1, round(5 * factor)))
        bevel_draw.line(scaled([(526, 176), (790, 790)], factor, symbol_scale), fill=(13, 30, 45, 145), width=max(1, round(7 * factor)))
        bevel_draw.line(scaled([(512, 455), (675, 804)], factor, symbol_scale), fill=(155, 181, 200, 125), width=max(1, round(5 * factor)))
        bevel.putalpha(ImageChops.multiply(bevel.getchannel("A"), body_mask))
        canvas.alpha_composite(bevel)

        beam_glow = beam_mask.filter(ImageFilter.GaussianBlur(round(13 * factor)))
        canvas.alpha_composite(tinted(beam_glow, (24, 166, 189), 80))
        canvas.alpha_composite(tinted(shifted(beam_mask, 0, round(5 * factor)), (5, 58, 76), 230))
        beam_face = gradient(
            canvas_size,
            [(0, (102, 237, 240)), (0.48, (17, 169, 188)), (1, (10, 112, 157))],
            [(0, (12, 132, 171)), (0.5, (36, 206, 211)), (1, (13, 119, 165))],
        ).convert("RGBA")
        beam_face.putalpha(beam_mask)
        canvas.alpha_composite(beam_face)

        pulse = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        pulse_draw = ImageDraw.Draw(pulse)
        pulse_draw.line(scaled([(438, 643), (586, 643)], factor, symbol_scale), fill=(235, 255, 255, 225), width=max(1, round(4 * factor)))
        pulse_draw.ellipse(
            (round(503 * factor), round(645 * factor), round(521 * factor), round(663 * factor)),
            fill=(250, 255, 255, 255),
        )
        pulse.putalpha(ImageChops.multiply(pulse.getchannel("A"), beam_mask))
        canvas.alpha_composite(pulse)

    if not transparent:
        background = add_light_background(canvas_size)
        background.alpha_composite(canvas)
        canvas = background

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def draw_logo(size, transparent=False, monochrome=False, symbol_scale=1.04, theme="dark"):
    if theme == "light":
        return draw_light_logo(size, transparent, monochrome, symbol_scale)

    supersample = max(2, min(6, ceil(256 / size)))
    canvas_size = size * supersample
    factor = canvas_size / VIEWBOX
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    body_mask = make_mask(canvas_size, factor, symbol_scale)

    shadow = shifted(body_mask, round(10 * factor), round(18 * factor)).filter(
        ImageFilter.GaussianBlur(round(23 * factor))
    )
    canvas.alpha_composite(tinted(shadow, (0, 0, 0), 165))

    if monochrome:
        mono_mask = ImageChops.lighter(body_mask, polygon_mask(canvas_size, factor, symbol_scale, BEAM))
        canvas.alpha_composite(tinted(shifted(mono_mask, round(5 * factor), round(7 * factor)), (11, 25, 38), 255))
        face = Image.new("RGBA", (canvas_size, canvas_size), (255, 255, 255, 0))
        face.putalpha(mono_mask)
        canvas.alpha_composite(face)
    else:
        canvas.alpha_composite(tinted(shifted(body_mask, round(20 * factor), round(24 * factor)), (12, 30, 47)))

        left_plane = [(497, 164), (512, 164), (512, 455), (348, 816), (214, 816)]
        right_plane = [(512, 164), (527, 164), (810, 816), (676, 816), (512, 455)]
        left_mask = ImageChops.multiply(polygon_mask(canvas_size, factor, symbol_scale, left_plane), body_mask)
        right_mask = ImageChops.multiply(polygon_mask(canvas_size, factor, symbol_scale, right_plane), body_mask)
        left_light = gradient(
            canvas_size,
            [(0, (248, 252, 255)), (0.50, (219, 232, 241)), (1, (161, 181, 198))],
            [(0, (250, 253, 255)), (1, (202, 218, 231))],
        ).convert("RGBA")
        left_light.putalpha(left_mask)
        canvas.alpha_composite(left_light)
        right_shade = gradient(
            canvas_size,
            [(0, (186, 205, 221)), (0.45, (143, 164, 183)), (1, (89, 111, 132))],
            [(0, (199, 215, 228)), (1, (105, 127, 147))],
        ).convert("RGBA")
        right_shade.putalpha(right_mask)
        canvas.alpha_composite(right_shade)

        bevel = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        bevel_draw = ImageDraw.Draw(bevel)
        bevel_draw.line(scaled([(498, 175), (228, 790)], factor, symbol_scale), fill=(255, 255, 255, 185), width=max(1, round(5 * factor)))
        bevel_draw.line(scaled([(526, 176), (790, 790)], factor, symbol_scale), fill=(35, 54, 72, 140), width=max(1, round(7 * factor)))
        bevel_draw.line(scaled([(512, 455), (675, 804)], factor, symbol_scale), fill=(43, 62, 79, 115), width=max(1, round(5 * factor)))
        bevel.putalpha(ImageChops.multiply(bevel.getchannel("A"), body_mask))
        canvas.alpha_composite(bevel)

        beam_mask = polygon_mask(canvas_size, factor, symbol_scale, BEAM)
        beam_glow = beam_mask.filter(ImageFilter.GaussianBlur(round(16 * factor)))
        canvas.alpha_composite(tinted(beam_glow, (22, 218, 246), 118))
        canvas.alpha_composite(tinted(shifted(beam_mask, 0, round(5 * factor)), (5, 36, 58), 245))
        beam_face = gradient(
            canvas_size,
            [(0, (165, 255, 255)), (0.48, (41, 218, 239)), (1, (20, 144, 210))],
            [(0, (27, 170, 212)), (0.5, (54, 238, 244)), (1, (31, 147, 219))],
        ).convert("RGBA")
        beam_face.putalpha(beam_mask)
        canvas.alpha_composite(beam_face)

        pulse = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
        pulse_draw = ImageDraw.Draw(pulse)
        pulse_draw.line(scaled([(438, 643), (586, 643)], factor, symbol_scale), fill=(235, 255, 255, 220), width=max(1, round(4 * factor)))
        pulse_draw.ellipse(
            (
                round((503) * factor),
                round((645) * factor),
                round((521) * factor),
                round((663) * factor),
            ),
            fill=(250, 255, 255, 250),
        )
        pulse_mask = ImageChops.multiply(pulse.getchannel("A"), beam_mask)
        pulse.putalpha(pulse_mask)
        canvas.alpha_composite(pulse)

    if not transparent:
        background = add_background(canvas_size)
        background.alpha_composite(canvas)
        canvas = background

    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def render_icon(size, transparent=False, monochrome=False, symbol_scale=1.04, theme="dark"):
    result = draw_logo(size, transparent=transparent, monochrome=monochrome, symbol_scale=symbol_scale, theme=theme)
    return result if transparent else result.convert("RGB")


def save_iconset(iconset, theme="dark"):
    iconset.mkdir(parents=True, exist_ok=True)
    for logical_size, scale_factor in ((16, 1), (16, 2), (32, 1), (32, 2), (128, 1), (128, 2), (256, 1), (256, 2), (512, 1), (512, 2)):
        pixel_size = logical_size * scale_factor
        suffix = "@2x" if scale_factor == 2 else ""
        render_icon(pixel_size, theme=theme).save(iconset / f"icon_{logical_size}x{logical_size}{suffix}.png", optimize=True)


def save_icns(iconset, output):
    chunk_types = {
        b"icp4": "icon_16x16.png",
        b"icp5": "icon_32x32.png",
        b"icp6": "icon_32x32@2x.png",
        b"ic07": "icon_128x128.png",
        b"ic08": "icon_128x128@2x.png",
        b"ic09": "icon_256x256@2x.png",
        b"ic10": "icon_512x512@2x.png",
    }
    chunks = []
    for chunk_type, filename in chunk_types.items():
        payload = (iconset / filename).read_bytes()
        chunks.append(chunk_type + struct.pack(">I", len(payload) + 8) + payload)
    body = b"".join(chunks)
    output.write_bytes(b"icns" + struct.pack(">I", len(body) + 8) + body)


def save_ios(root=ROOT, theme="dark"):
    appicon = root / "ios/AppIcon.appiconset"
    appicon.mkdir(parents=True, exist_ok=True)
    render_icon(1024, theme=theme).save(appicon / "AppIcon.png", optimize=True)
    (appicon / "Contents.json").write_text(
        json.dumps(
            {
                "images": [{"filename": "AppIcon.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}],
                "info": {"author": "xcode", "version": 1},
            },
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )


def save_android(root=ROOT, theme="dark"):
    android = root / "android"
    android.mkdir(parents=True, exist_ok=True)
    background_color = "#050911" if theme == "dark" else "#F5F8FB"
    foreground = render_icon(432, transparent=True, symbol_scale=0.83, theme=theme)
    foreground.save(android / "ic_launcher_foreground.png", optimize=True)
    render_icon(432, transparent=True, monochrome=True, symbol_scale=0.83, theme=theme).save(android / "ic_launcher_monochrome.png", optimize=True)
    (add_background(432) if theme == "dark" else add_light_background(432)).save(android / "ic_launcher_background.png", optimize=True)

    for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
        target = android / "res" / f"mipmap-{density}"
        target.mkdir(parents=True, exist_ok=True)
        render_icon(size, symbol_scale=0.83, theme=theme).save(target / "ic_launcher.png", optimize=True)

    drawable = android / "res/drawable-nodpi"
    drawable.mkdir(parents=True, exist_ok=True)
    (android / "res/mipmap-anydpi-v26").mkdir(parents=True, exist_ok=True)
    (android / "res/drawable").mkdir(parents=True, exist_ok=True)
    foreground.save(drawable / "ic_launcher_foreground.png", optimize=True)
    render_icon(432, transparent=True, monochrome=True, symbol_scale=0.83, theme=theme).save(drawable / "ic_launcher_monochrome.png", optimize=True)
    (android / "res/mipmap-anydpi-v26/ic_launcher.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '  <background android:drawable="@drawable/ic_launcher_background"/>\n'
        '  <foreground android:drawable="@drawable/ic_launcher_foreground"/>\n'
        '  <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n'
        '</adaptive-icon>\n',
        encoding="utf-8",
    )
    (android / "res/drawable/ic_launcher_background.xml").write_text(
        '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n'
        f'  <solid android:color="{background_color}"/>\n'
        '</shape>\n',
        encoding="utf-8",
    )
    (android / "res/values").mkdir(parents=True, exist_ok=True)
    (android / "res/values/colors.xml").write_text(
        f'<resources>\n  <color name="kaiporbot_icon_background">{background_color}</color>\n</resources>\n',
        encoding="utf-8",
    )


def save_preview(root=ROOT, theme="dark"):
    display_sizes = (16, 24, 32, 48, 64, 128)
    scale = 4
    cell_width = 220
    cell_height = 260
    sheet = Image.new("RGB", (cell_width * 3, cell_height * 2), (239, 242, 245))
    draw = ImageDraw.Draw(sheet)
    for index, size in enumerate(display_sizes):
        column = index % 3
        row = index // 3
        left = column * cell_width
        top = row * cell_height
        display_size = min(size * scale, 160)
        icon = render_icon(size, theme=theme).resize((display_size, display_size), Image.Resampling.NEAREST)
        x = left + (cell_width - icon.width) // 2
        y = top + 24
        sheet.paste(icon, (x, y))
        draw.text((left + 12, top + 220), f"{size} px", fill=(23, 31, 40))
    sheet.save(root / "preview-small-sizes.png", optimize=True)


def write_light_svg(root):
    svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="metal" x1="0" y1="0" x2=".92" y2="1"><stop stop-color="#71869a"/><stop offset=".48" stop-color="#40586f"/><stop offset="1" stop-color="#1d3043"/></linearGradient>
    <linearGradient id="right" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#263d53"/><stop offset=".5" stop-color="#344e65"/><stop offset="1" stop-color="#60788d"/></linearGradient>
    <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#66e7e9"/><stop offset=".5" stop-color="#12a6bd"/><stop offset="1" stop-color="#0c719e"/></linearGradient>
    <radialGradient id="ambient"><stop stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#f0f5f9" stop-opacity="0"/></radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="170%" height="180%"><feGaussianBlur stdDeviation="20"/></filter>
    <filter id="glow" x="-60%" y="-300%" width="220%" height="700%"><feGaussianBlur stdDeviation="14"/></filter>
    <path id="A" fill-rule="evenodd" d="M497 164H527L810 816H676L512 455L348 816H214L497 164ZM512 420L407 660H617Z"/>
    <clipPath id="Aclip"><use href="#A"/></clipPath>
    <clipPath id="left"><path d="M497 164H512V455L348 816H214Z"/></clipPath>
    <clipPath id="rightFace"><path d="M512 164H527L810 816H676L512 455Z"/></clipPath>
  </defs>
  <rect width="1024" height="1024" fill="#f5f8fb"/>
  <ellipse cx="512" cy="520" rx="390" ry="450" fill="url(#ambient)"/>
  <use href="#A" transform="translate(7 12)" fill="#32485c" opacity=".24" filter="url(#shadow)"/>
  <use href="#A" transform="translate(20 24)" fill="#152737"/>
  <use href="#A" transform="translate(11 14)" fill="#293f53"/>
  <use href="#A" transform="translate(5 7)" fill="#556d82"/>
  <use href="#A" fill="url(#metal)"/>
  <path d="M512 164H527L810 816H676L512 455Z" fill="url(#right)" clip-path="url(#rightFace)"/>
  <path d="M498 175L228 790" stroke="#f3f9ff" stroke-opacity=".82" stroke-width="5" clip-path="url(#Aclip)"/>
  <path d="M526 176L790 790" stroke="#10283d" stroke-opacity=".52" stroke-width="7" clip-path="url(#Aclip)"/>
  <path d="M346 638H678L696 654L678 674H346L328 654Z" fill="#16a6bd" opacity=".32" filter="url(#glow)"/>
  <path d="M346 638H678L696 654L678 674H346L328 654Z" transform="translate(0 5)" fill="#07384b"/>
  <path d="M346 638H678L696 654L678 674H346L328 654Z" fill="url(#beam)"/>
  <path d="M438 643H586" stroke="#edffff" stroke-opacity=".9" stroke-width="4"/>
  <circle cx="512" cy="654" r="9" fill="#fff"/>
</svg>
'''
    root.mkdir(parents=True, exist_ok=True)
    (root / "KaiporBot-AppIcon.svg").write_text(svg, encoding="utf-8")
    assets = root / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    mark_svg = svg[svg.index("  <defs>"):svg.index("  <rect width=\"1024\"")]
    mark = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">\n' + mark_svg + '''  <use href="#A" transform="translate(20 24)" fill="#152737"/>
  <use href="#A" transform="translate(11 14)" fill="#293f53"/>
  <use href="#A" transform="translate(5 7)" fill="#556d82"/>
  <use href="#A" fill="url(#metal)"/>
  <path d="M512 164H527L810 816H676L512 455Z" fill="url(#right)" clip-path="url(#rightFace)"/>
  <path d="M498 175L228 790" stroke="#f3f9ff" stroke-opacity=".82" stroke-width="5" clip-path="url(#Aclip)"/>
  <path d="M346 638H678L696 654L678 674H346L328 654Z" transform="translate(0 5)" fill="#07384b"/>
  <path d="M346 638H678L696 654L678 674H346L328 654Z" fill="url(#beam)"/>
  <path d="M438 643H586" stroke="#edffff" stroke-opacity=".9" stroke-width="4"/><circle cx="512" cy="654" r="9" fill="#fff"/>
</svg>
'''
    (assets / "KaiporBot-Mark.svg").write_text(mark, encoding="utf-8")
    (assets / "KaiporBot-Mark-Monochrome.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><path fill="#152737" fill-rule="evenodd" d="M497 164H527L810 816H676L512 455L348 816H214L497 164ZM512 420L407 660H617Z"/><path fill="#152737" d="M346 638H678L696 654L678 674H346L328 654Z"/></svg>\n',
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--theme", choices=("dark", "light"), default="dark")
    parser.add_argument("--output-dir", type=Path, default=ROOT)
    args = parser.parse_args()
    root = args.output_dir.resolve()
    theme = args.theme
    root.mkdir(parents=True, exist_ok=True)
    (root / "assets").mkdir(parents=True, exist_ok=True)
    (root / "windows").mkdir(parents=True, exist_ok=True)
    png_dir = root / "png"
    png_dir.mkdir(exist_ok=True)
    for size in (16, 24, 32, 48, 64, 96, 128, 256, 512, 1024):
        render_icon(size, theme=theme).save(png_dir / f"KaiporBot-AppIcon-{size}.png", optimize=True)
    for size in (512, 1024):
        render_icon(size, transparent=True, theme=theme).save(root / "assets" / f"KaiporBot-Mark-{size}.png", optimize=True)
    render_icon(1024, transparent=True, monochrome=True, theme=theme).save(root / "assets" / "KaiporBot-Mark-Monochrome.png", optimize=True)

    save_ios(root, theme)
    save_android(root, theme)

    iconset = root / "macos/KaiporBot.iconset"
    save_iconset(iconset, theme)
    save_icns(iconset, root / "macos/KaiporBot.icns")
    render_icon(1024, theme=theme).save(root / "windows/KaiporBot.ico", format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    save_preview(root, theme)
    if theme == "light":
        write_light_svg(root)
        (root / "README.md").write_text(
            "# KaiPorBot App Icon — Light Titanium\n\n"
            "Light-mode companion to the dimensional midnight icon. A precision-cut graphite titanium A, restrained teal AI signal, cool porcelain background, and matched desktop/mobile exports.\n\n"
            "- `png/KaiporBot-AppIcon-1024.png` — 1024×1024 master for App Store handoff.\n"
            "- `macos/KaiporBot.icns` — macOS icon; `macos/KaiporBot.iconset/` contains source sizes.\n"
            "- `windows/KaiporBot.ico` — Windows multi-resolution icon.\n"
            "- `ios/AppIcon.appiconset/` — Xcode universal iOS icon.\n"
            "- `android/` — adaptive icon layers and density-specific launcher images.\n"
            "- `KaiporBot-AppIcon.svg` and `assets/*.svg` — editable vector sources.\n"
            "- `preview-small-sizes.png` — legibility check at common UI sizes.\n\n"
            "Regenerate with `python3 render_icons.py --theme light --output-dir <folder>`. Requires Pillow.\n",
            encoding="utf-8",
        )


if __name__ == "__main__":
    main()
