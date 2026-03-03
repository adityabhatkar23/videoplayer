export function formatTime(seconds) {
  if (isNaN(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function createBlobUrl(file) {
  return URL.createObjectURL(file);
}

export function revokeBlobUrl(url) {
  if (url) URL.revokeObjectURL(url);
}