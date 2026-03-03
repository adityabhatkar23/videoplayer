import VideoPlayer from "./components/VideoPlayer/index.jsx";
import { useState } from "react";
export default function App() {
  const [file, setFile] = useState(null);

  return (
    <div>
      <input
        type="file"
        accept="video/*,.mkv"
        onChange={e => setFile(e.target.files[0])}
      />
      <VideoPlayer file={file} />
    </div>
  );
}