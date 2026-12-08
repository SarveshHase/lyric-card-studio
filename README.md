# LyricCard Studio

A web-based studio for turning song lyrics and background photos into high-resolution, Spotify-style lyrics cards ready to share on Instagram Stories, Instagram Posts, WhatsApp Status, X (Twitter), Pinterest, and custom social formats.

## Features

- **Auto-Import from Streaming Links**
  - Paste a track URL from **Spotify**, **YouTube Music / YouTube**, **Apple Music**, **Deezer**, **SoundCloud**, or other streaming platforms to automatically populate the **song title**, **artist name**, and **album cover art** (plus auto-extract matching Spotify card colors!).
- **Multilingual Lyrics Support**
  - Paste lyrics in any language — **Hindi / Devanagari**, **Arabic / Urdu (RTL)**, **Japanese**, **Korean**, **Chinese**, **Spanish**, **Cyrillic**, and more — with built-in Noto Sans script fonts, automatic RTL direction handling, and CJK-aware line wrapping.
- **Spotify-Style Lyrics Layouts**
  - **Spotify Card**: Floating rounded lyric card over a blurred background scene.
  - **Full Bleed**: Immersive full-canvas lyrics over your background photo with cinematic scrims.
  - **Cover Hero**: Framed cover image at the top with bold lyrics stacked below.
- **Card Surfaces & Dynamic Color Extraction**
  - Choose between **Frosted Glass** (live backdrop refraction), **Spotify Solid**, and **Gradient** card styles.
  - Automatically extracts matching dominant & accent color palettes from any uploaded or pasted background image, plus 10 curated Spotify-inspired palettes and custom color pickers.
- **Spotify Synced Line Highlight**
  - Toggle highlight mode to emphasize specific lines at full brightness while softly dimming surrounding lines, just like Spotify's live lyrics view.
- **Background & Cover Art Controls**
  - Upload, drag-and-drop onto the preview, or press `Ctrl+V` / `Cmd+V` anywhere to paste a background image from your clipboard.
  - Drag directly on the canvas to reposition your photo, and adjust **Blur**, **Dim/Darken**, **Vignette**, **Zoom**, and **Film Grain**.
  - Optional custom album cover thumbnail (defaults to your background image).
- **Multiple Named Saved Views**
  - Save unlimited custom-named views (e.g., `Insta Post`, `Twitter 16:9`, `Spotify Story`) storing your preferred layout, card style, colors, typography, effects, handle, resolution, and export settings. Switch views in 1 click from the top bar or **Format & Export** tab without losing your pasted lyrics or uploaded photos, rename or update any view anytime, and star any view to load automatically as your startup default.
- **Social Media Format Presets & Pixel-Exact Export**
  - Built-in presets for Instagram Story / Reels / WhatsApp (`1080×1920`, 9:16), Instagram Portrait Post (`1080×1350`, 4:5), Instagram Square (`1080×1080`, 1:1), X / Twitter (`1600×900`, 16:9), Pinterest (`1000×1500`, 2:3), LinkedIn / Facebook (`1200×630`, 1.91:1), and Custom `W × H` dimensions.
  - Direct HTML5 Canvas 2D renderer ensures 1:1 WYSIWYG parity between preview and export.
  - Download lossless **PNG** or **JPEG** at **1×** or **2× Ultra-HD**, copy directly to clipboard, or share via the Web Share API.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** + **Tailwind CSS v4**
- **HTML5 Canvas 2D** rendering engine (zero external screenshot dependencies)
- **Lucide React** icons

## Getting Started

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Type-check and build for production
npm run build

# Preview the production build with Vite
npm run preview

# Run the standalone production server (serves dist/ + /api/resolve-track)
npm start
```

## Deploying on Render (Single Web Service)

Deploy this repository as a **Node Web Service** (no separate backend deploy required):

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Health Check Path (optional):** `/api/health`

## Project Structure

```text
lyric-card-studio/
├── index.html                   # App entry & multilingual Google Fonts
├── server/
│   ├── index.mjs                # Standalone Node production server (serves dist/ + API)
│   ├── resolveTrack.mjs         # Shared Spotify/YT Music/Apple/Deezer/SoundCloud/OG resolver
│   └── trackResolverPlugin.ts   # Vite dev/preview middleware using resolveTrack.mjs
├── src/
│   ├── App.tsx                  # Main workspace, link import, clipboard paste & export
│   ├── presets.ts               # Social media resolutions, Spotify palettes & sample vibes
│   ├── types.ts                 # TypeScript config & preset interfaces
│   ├── index.css                # Tailwind setup & custom studio slider/grid styles
│   ├── components/
│   │   ├── CanvasPreview.tsx    # Live WYSIWYG canvas stage with drag-to-pan & file drop
│   │   ├── ControlPanel.tsx     # Lyrics, Design & Format/Export inspector tabs
│   │   └── SavedViewsMenu.tsx   # Top-bar Saved Views quick switcher & manager popover
│   └── utils/
│       ├── canvasRenderer.ts    # High-DPI Spotify lyrics card Canvas 2D renderer (RTL/CJK aware)
│       ├── colorExtractor.ts    # Dominant color extraction & contrast utilities
│       ├── settingsStorage.ts   # LocalStorage persistence for saved default settings
│       └── trackImporter.ts     # Client helper for streaming link metadata resolution
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## License

MIT
