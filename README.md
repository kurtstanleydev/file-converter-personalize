# Universal File Converter

```text
  [ HEIC · JPG · PNG · WebP · MP4 · MOV · MP3 · FLAC · PDF · DOCX · TXT · ZIP · 7Z · RAR ]
                                          │
                                          ▼
                   SELF-HOSTED NODE / EXPRESS WORKBENCH
             sharp · FFmpeg · pdf-lib · mammoth · Tesseract · 7za
                                          │
                                          ▼
            [ Converted File / Batch ZIP ]   ──►   [ 1-Hour Auto-Shred ]
```

**Drop any file in. Tweak it in place. Convert it locally. Shred it automatically.**

No sketchy cloud converter popups, no "3 free conversions left today" paywalls, and no uploading private contracts or family HEIC photos to a stranger's server. **File Converter Personalize** pairs a **React 19 + Vite 8** workbench with an all-in-one local **Node.js / Express** engine whose native binaries (`ffmpeg`, `ffprobe`, `7za`) install automatically via npm.

## What You Can Throw At It

| Domain | Engine | Formats | Per-File Editor Drawer Controls |
| :--- | :--- | :--- | :--- |
| **Images** | `sharp`, `heic-convert` | `HEIC`, `HEIF`, `JPG`, `PNG`, `WebP` &rarr; `JPG`, `PNG`, `WebP`, `SVG` | Crop, aspect-safe resize, rotate, flip H/V, grayscale, invert, quality slider, EXIF privacy strip |
| **Audio & Video** | `fluent-ffmpeg` + bundled `ffmpeg` / `ffprobe` | `MP4`, `MOV`, `MKV`, `AVI`, `MP3`, `WAV`, `FLAC`, `M4A` | Start/duration trim, video bitrate, FPS, resolution, audio bitrate, sample rate, channel count |
| **Docs & eBooks** | `pdf-lib`, `pdf-parse`, `mammoth`, `docx`, `adm-zip` | `DOCX ↔ PDF`, `PDF` smart compress, `TXT → PDF/DOCX`, `PDF → TXT`, `TXT/DOCX/PDF → EPUB` | WinAnsi sanitization, wrapped page flow, object-stream PDF compression, valid uncompressed-`mimetype` EPUB packaging |
| **OCR** | `tesseract.js` | Scanned images &rarr; `.txt` or `.docx` | Selectable OCR language code (default `eng`) |
| **Archives** | `adm-zip`, `node-7z` + `7zip-bin` | Unpack `ZIP`, `7Z`, `RAR` &rarr; `.zip`; pack folders &rarr; `ZIP` or `7Z` | Zero manual 7-Zip install required |
| **Metadata** | `music-metadata`, `node-id3`, `sharp` | Inspect audio/image specs; edit `.mp3` ID3 tags | Update `title`, `artist`, `album`, `genre` in place; inspect image dimensions & EXIF presence |

## Privacy Shredder (`server/cleanup.js`)

- Every upload lives inside an isolated UUID job folder (`100 MB` max file limit).
- Every **10 minutes**, the background shredder sweeps `server/uploads/` and `server/converted/` and permanently deletes anything older than **1 hour**.
- Don't want to wait? Hit `POST /api/delete` from the UI to wipe an uploaded or converted file immediately.

## Two-Terminal Quick Start

Requires **Node.js 18+**.

```bash
git clone https://github.com/kurtstanleydev/file-converter-personalize.git
cd file-converter-personalize
```

```bash
# Terminal 1 — Conversion API (:5000)
cd server && npm install && npm run dev

# Terminal 2 — React 19 Workbench (:5173)
cd client && npm install && npm run dev
```

*(Point `VITE_API_URL` in `client/.env` to your server URL if hosting on a LAN box or VPS.)*

<details>
<summary><strong>REST API Endpoints &amp; Project Layout</strong></summary>

| Method & Route | Action |
| :--- | :--- |
| `POST /api/upload` | Upload a file (`multipart/form-data`), allocate a `jobId`, and return extracted metadata |
| `GET /api/metadata/:jobId/:filename` | Inspect audio/image metadata |
| `POST /api/metadata/edit` | Write updated MP3 ID3 tags in place |
| `POST /api/convert` | Queue an async conversion job with format-specific options |
| `GET /api/status/:jobId/:filename` | Poll job status (`processing`, `completed`, `failed`) |
| `GET /api/download/:jobId/:filename` | Download a single converted file |
| `GET /api/download-all/:jobId` | Download all converted outputs in the session as one `.zip` |
| `POST /api/delete` | Immediately shred an uploaded or converted file |

```text
├── client/   # React 19 + Vite 8 UI (DropZone, FileCard, EditorDrawer, CloudIntegration)
└── server/   # Express API (server.js, converters.js, cleanup.js)
```

</details>
