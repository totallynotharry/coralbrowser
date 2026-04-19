# Coral Browser

Coral Browser is a privacy-first desktop browser built with Electron for Windows, macOS, and Linux.

## Core privacy model

- Zero telemetry by default (no analytics, no crash reporting uploads, no behavior collection).
- Built-in ad and tracker blocker with selectable list profiles (`default`, `strict`, `aggressive`).
- URL cleanup that strips common tracking parameters (`utm_*`, `gclid`, `fbclid`, etc.).
- User-agent masking through configurable request header override.
- Fingerprinting resistance by introducing deterministic canvas and WebGL spoofing.
- Permission-hardening defaults (denies media/geolocation/notifications by default).

## Built-in tools

- Vertical tabs and lightweight tab grouping.
- Picture-in-picture trigger for active page video.
- Markdown notes panel with local persistence.
- Screenshot capture tool.
- Video downloader helper workflow for `yt-dlp` (supports major sites such as YouTube/TikTok when `yt-dlp` is installed).
- AI summarizer panel with configurable provider endpoint + model (OpenAI-compatible, Anthropic-compatible, or Ollama-style endpoints).

## Customization

- Themes: Nord, Dracula, Retro, Solarized.
- Accent color picker.
- Custom wallpaper (image or looping video file).

## Development

```bash
npm install
npm start
```

## Build packages

```bash
npm run dist
```


## GitHub Releases (EXE, DMG, DEB)

A GitHub Actions workflow is included at `.github/workflows/release.yml`.

- Push a version tag like `v0.1.0`.
- The workflow builds platform packages on native runners:
  - Windows: `.exe` (NSIS)
  - macOS: `.dmg`
  - Linux: `.deb`
- Artifacts are published to the GitHub **Releases** section via `electron-builder`.
- Ensure GitHub Actions has `contents: write` permission (already set in workflow) so upload/publish can succeed.

This uses `electron-builder` targets for:
- Windows: NSIS
- macOS: DMG
- Linux: AppImage + DEB
