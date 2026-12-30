# Universal File Converter

```text
  [ HEIC · JPG · PNG · WebP · MP4 · MOV · MP3 · FLAC · PDF · DOCX · TXT · ZIP · 7Z · RAR ]
                                          │
                                          ▼
                   LOCAL NODE / EXPRESS CONVERSION ENGINE
             sharp · FFmpeg · pdf-lib · mammoth · Tesseract · 7za
                                          │
                                          ▼
            [ Converted Output / Batch ZIP ]   ──►   [ 1-Hour Auto-Shred ]
```

**Self-hosted multi-format conversion workbench for images, audio, video, documents, OCR, archives, and ID3/EXIF metadata — with automatic 1-hour privacy shredding.**

---

Skip ad-ridden cloud converter sites, arbitrary file-count paywalls, and handing private PDFs or photos to third-party servers. **File Converter Personalize** runs entirely on your own machine (or private host), pairing a **React 19 + Vite 8** drag-and-drop workbench with a local **Node.js / Express** conversion engine powered by `sharp`, bundled `FFmpeg`, `pdf-lib`, `Tesseract.js`, and `7-Zip`.

## Supported Format & Processing Matrix

| Domain | Engine | Input / Output Formats | Built-In Tweaks & Controls |
| :--- | :--- | :--- | :--- |
| **Images** | `sharp`, `heic-convert` | `HEIC`, `HEIF`, `JPG`, `PNG`, `WebP` -> `JPG`, `PNG`, `WebP`, `SVG` wrapper | Crop, resize (aspect-safe), rotate, horizontal/vertical flip, grayscale, invert, quality/compression tuning, EXIF metadata stripping |
| **Audio & Video** | `fluent-ffmpeg` + bundled `ffmpeg`/`ffprobe` | Media -> `MP4` (`libx264`/`aac`), `MOV`, `MKV`, `AVI`, `MP3` (`libmp3lame`), `WAV`, `FLAC`, `M4A` | Start/duration trimming, video bitrate, FPS, output resolution, audio bitrate, sample rate, channel count |
| **Documents & eBooks** | `pdf-lib`, `pdf-parse`, `mammoth`, `docx`, `adm-zip` | `DOCX -> PDF`, `PDF -> DOCX`, `PDF -> PDF` (smart object-stream compression), `TXT -> PDF/DOCX`, `PDF -> TXT`, `TXT/DOCX/PDF -> EPUB` | WinAnsi text sanitization, automatic page-flow wrapping, standards-compliant uncompressed `mimetype` EPUB packaging |
| **OCR** | `tesseract.js` | Scanned images -> `.txt` or `.docx` | Configurable language code (defaults to `eng`) |
| **Archives** | `adm-zip`, `node-7z` + `7zip-bin` | Unpack `ZIP`, `7Z`, `RAR` -> extracted `.zip`; pack folders -> `ZIP`, `7Z` | Bundled `7za` binary — no manual system 7-Zip install required |
| **Metadata** | `music-metadata`, `node-id3`, `sharp` | Audio (`MP3`, `FLAC`, `M4A`, `WAV`) & Image (`JPG`, `PNG`) inspection | In-place MP3 ID3 tag editing (`title`, `artist`, `album`, `genre`) + EXIF presence detection |

## Privacy-First Auto-Destruct Pipeline

Every upload is isolated inside a per-job UUID directory under `server/uploads/` and `server/converted/` (capped at **100 MB** per file via Multer). [`server/cleanup.js`](server/cleanup.js) starts an automated shredder at boot that sweeps both directories **every 10 minutes** and permanently removes any file or job folder older than **1 hour**.

## REST API Surface (`server/server.js`)

| Method & Route | Purpose |
| :--- | :--- |
| `POST /api/upload` | Accepts a file (`multipart/form-data`), creates a `jobId`, and immediately returns extracted metadata |
| `GET /api/metadata/:jobId/:filename` | Reads audio/image metadata for an uploaded file |
| `POST /api/metadata/edit` | Writes updated ID3 tags directly to an uploaded `.mp3` and returns refreshed metadata |
| `POST /api/convert` | Queues an asynchronous conversion job with format-specific options (crop, trim, bitrate, OCR language, archive mode) |
| `GET /api/status/:jobId/:filename` | Polls real-time job status and progress (`processing`, `completed`, `failed`) |
| `GET /api/download/:jobId/:filename` | Streams a single converted artifact back to the client |
| `GET /api/download-all/:jobId` | Packages all converted files in a job session into a single batch `.zip` download |
| `POST /api/delete` | Immediately shreds an uploaded or converted file before the 1-hour auto-destruct window |

## Project Layout

```text
├── client/                  # React 19 + Vite 8 + Lucide UI
│   └── src/components/      # DropZone, FileCard, EditorDrawer, CloudIntegration
└── server/                  # Express 4 conversion & shredding backend
    ├── server.js            # Upload, metadata, job queue & download endpoints
    ├── converters.js        # Image, Media, Document/EPUB, OCR, Archive & Metadata engines
    └── cleanup.js           # 10-minute interval / 1-hour TTL auto-destruct scheduler
```

## Quick Start

Requires **Node.js 18+**. All native conversion binaries (`ffmpeg`, `ffprobe`, `7za`) install automatically via npm.

```bash
git clone https://github.com/kurtstanleydev/file-converter-personalize.git
cd file-converter-personalize
```

**Terminal 1 — Backend API (`:5000`):**

```bash
cd server
npm install
npm run dev
```

**Terminal 2 — Frontend Workbench (`:5173`):**

```bash
cd client
npm install
# Optional: set VITE_API_URL=http://localhost:5000 in client/.env if hosting remotely
npm run dev
```

Open `http://localhost:5173`, drop in any supported file, tune per-file options in the **Editor Drawer**, and convert locally.
