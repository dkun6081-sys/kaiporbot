# KaiPorBot App Icons — Light + Dark

Two matched icon themes for desktop and mobile delivery. Both preserve the KaiPorBot A mark and dimensional titanium construction; the light version pairs graphite titanium with a cool porcelain field, while the dark version uses silver titanium on midnight navy. A restrained cyan/teal signal connects the two.

## Included

- `dark/` — existing midnight theme exports.
- `light/` — matching light theme exports.
- `preview-dual-theme.png` — side-by-side presentation preview.
- `render_icons.py` — Pillow-based generator for PNG, macOS, Windows, iOS, Android, and small-size preview assets.

## Platform files in each theme

- `png/KaiporBot-AppIcon-1024.png` — 1024×1024 master raster for app-store handoff.
- `macos/KaiporBot.icns` and `macos/KaiporBot.iconset/` — macOS icon and source sizes.
- `windows/KaiporBot.ico` — Windows multi-resolution icon (16–256 px).
- `ios/AppIcon.appiconset/` — Xcode universal iOS App Store icon.
- `android/` — adaptive icon layers and density-specific launcher images.
- `KaiporBot-AppIcon.svg` and `assets/` — editable full-color and mark sources.
- `png/` — square raster exports from 16 to 1024 px.

The full-bleed square PNGs leave corner masking to each operating system. Android adaptive art is composed from foreground and background layers.

## Regenerate

Requires Python 3 and Pillow. From this folder, run:

```bash
python3 render_icons.py --theme dark --output-dir dark
python3 render_icons.py --theme light --output-dir light
```
