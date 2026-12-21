# KaiPorBot App Icon — Dimensional Titanium

An international, engineering-led interpretation of the KaiPorBot mark: a precision-cut titanium A, a restrained cyan AI signal, and a deep midnight field. The visual language takes first-principles cues from product engineering—clarity, utility, and legibility—without imitating a person or another company's identity.

## Use

- `png/KaiporBot-AppIcon-1024.png` — master raster icon; use for app stores and design handoff.
- `macos/KaiporBot.icns` — macOS app and Finder icon.
- `windows/KaiporBot.ico` — Windows multi-resolution icon.
- `ios/AppIcon.appiconset/` — Xcode universal iOS app icon.
- `android/` — adaptive icon layers and density-specific launcher PNGs.
- `KaiporBot-AppIcon.svg` — editable full-color square icon source.
- `assets/KaiporBot-Mark.svg` — transparent dimensional mark source.
- `assets/KaiporBot-Mark-Monochrome.svg` — white monochrome mark for tinting.
- `preview-small-sizes.png` — legibility check at common UI sizes.

The platform PNGs are full-bleed square files; let each operating system apply its own icon mask. Android adaptive foreground art is reduced into the central safe area. The mark uses the KaiPorBot A silhouette and signal-bar motif, refined with layered extrusion, metallic face planes, edge highlights, and a small luminous pulse.

## Regenerate

Requires Python 3 and Pillow. The `.icns` file is assembled from standard PNG icon chunks:

```bash
python3 render_icons.py
```
