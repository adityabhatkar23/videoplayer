# React Video Player

A browser-based video player that supports multiple audio track switching for local media files. No server, no uploads, no re-encoding.

---

## Features

- Load local video files directly from disk
- Switch between multiple audio tracks (e.g. dubbed languages)
- Play, pause, seek, skip forward and backward
- Volume control and mute
- Automatic audio/video drift correction
- Lazy file reading — only loads what it needs, not the entire file

---

## Stack

- React
- [mediabunny](https://mediabunny.dev) — audio demuxing and decoding
- [@mediabunny/ac3](https://mediabunny.dev) — AC3/EAC3 (Dolby Digital) support
- Web Audio API — audio scheduling and playback
- Vite

---

## Getting Started

```bash
git clone https://github.com/adityabhatkar23/videoplayer.git
cd your-repo
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in Chrome or Edge.

---

## Project Structure

```
src/
└── components/
    └── VideoPlayer/
        ├── index.jsx         — main component, UI and wiring
        ├── useAudioEngine.js — audio playback and scheduling
        ├── useAudioSync.js   — drift correction
        └── utils.js          — helper functions
```

---

## Usage

Pass a file from a parent component:

```jsx
import { useState } from "react";
import VideoPlayer from "./components/VideoPlayer";

export default function App() {
  const [file, setFile] = useState(null);

  return (
    <div>
      <input
        type="file"
        accept="video/*,.mkv"
        onChange={(e) => setFile(e.target.files[0])}
      />
      <VideoPlayer file={file} />
    </div>
  );
}
```

---

## Vite Config

These headers are required for the Web Audio API to work correctly:

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
});
```

---

## Supported Codecs

| Codec      | Status                        |
| ---------- | ----------------------------- |
| AAC        | supported                     |
| MP3        | supported                     |
| Opus       | supported                     |
| AC3 / EAC3 | supported via @mediabunny/ac3 |
| DTS        | not supported                 |

---

## Limitations

- PGS image-based subtitles (Blu-ray) are not supported
- DTS audio is not supported in the browser
- Tested on Chrome and Edge — Firefox and Safari have limited compatibility

---

## License

MIT
