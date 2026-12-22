# Kaipor Bot brand assets

`KaiporBot-Icons-Dual-Theme/` is the complete user-supplied icon package, extracted without modifying its source files. The attached and Desktop ZIPs had the same SHA-256: `7baf17def3b7538ed8a20ed0436a07e1427ad1bc1ebc5b0e310250f29ccc336b`. `prepare_macos_icons.py` keeps the artwork unchanged, then centers it in an 87.5%-sized rounded frame with transparent outside corners. The frame scale matches Safari's measured Dock icon bounds; the same masked master produces both the `.icns` exports and the light/dark runtime Dock PNGs.

Desktop mapping:

- macOS package icon: `KaiporBot-Icons-Dual-Theme/light/macos/KaiporBot-Desktop.icns`
- Windows package icon: `KaiporBot-Icons-Dual-Theme/light/windows/KaiporBot.ico`
- Linux package icon: `KaiporBot-Icons-Dual-Theme/light/KaiporBot-AppIcon.svg`
- macOS runtime windows and Dock: `electron/resources/kaiporbot-app-icon-macos-light.png` and `electron/resources/kaiporbot-app-icon-macos-dark.png`, selected from the system light/dark appearance.
- Other desktop runtime icons: existing rounded `electron/resources/kaiporbot-app-icon-light.png` and `electron/resources/kaiporbot-app-icon-dark.png` remain unchanged.

Static installer artwork uses the light variant. Both original themes and all iOS/Android resources are retained for future use. Mobile resources are not wired into a mobile project in Phase 1. The desktop preparation script uses the supplied `render_icons.py` to generate separate exports; it does not overwrite the supplied source assets.
