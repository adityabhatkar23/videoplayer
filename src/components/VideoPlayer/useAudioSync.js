import { useRef } from "react";

export function useAudioSync() {
  const syncIntervalRef = useRef(null);

  const stopDriftCorrection = () => {
    if (syncIntervalRef.current) {
      clearInterval(syncIntervalRef.current);
      syncIntervalRef.current = null;
    }
  };

  const startDriftCorrection = ({
    videoRef,
    audioCtxRef,
    wallClockBaseRef,
    firstTimestampRef,
    currentTrackIdxRef,
    onResync,
  }) => {
    stopDriftCorrection();
    syncIntervalRef.current = setInterval(() => {
      const video = videoRef.current;
      const ctx = audioCtxRef.current;
      if (!video || !ctx || video.paused) return;
      if (wallClockBaseRef.current === null || firstTimestampRef.current === null) return;

      const audioTime = firstTimestampRef.current + (ctx.currentTime - wallClockBaseRef.current);
      const drift = Math.abs(video.currentTime - audioTime);

      if (drift > 0.2) {
        console.warn(`Drift: ${drift.toFixed(3)}s — resyncing`);
        onResync(currentTrackIdxRef.current, video.currentTime);
      }
    }, 3000);
  };

  return { startDriftCorrection, stopDriftCorrection };
}