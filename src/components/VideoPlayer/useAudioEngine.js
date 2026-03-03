import { useRef, useCallback } from "react";
import { AudioBufferSink } from "mediabunny";

export function useAudioEngine() {
  const audioCtxRef = useRef(null);
  const gainNodeRef = useRef(null);
  const audioSourceRef = useRef(null);
  const abortControllerRef = useRef(null);
  const wallClockBaseRef = useRef(null);
  const firstTimestampRef = useRef(null);

  const getAudioCtx = () => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext();
    return audioCtxRef.current;
  };

  const stopAudio = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioSourceRef.current) {
      try { audioSourceRef.current.stop(); } catch (e) {}
      audioSourceRef.current.disconnect();
      audioSourceRef.current = null;
    }
  };

  const playAudioTrack = useCallback(async ({
    track,
    startTime = 0,
    volume,
    isMuted,
    videoRef,
    onStart,
    onStatus,
  }) => {
    if (!track) return;

    stopAudio();

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const { signal } = controller;

    onStatus("Loading track...");

    const ctx = getAudioCtx();
    if (ctx.state === "suspended") await ctx.resume();

    const sink = new AudioBufferSink(track);

    const gainNode = ctx.createGain();
    gainNode.gain.value = isMuted ? 0 : volume;
    gainNodeRef.current = gainNode;
    gainNode.connect(ctx.destination);

    wallClockBaseRef.current = null;
    firstTimestampRef.current = null;
    onStatus("");

    const SCHEDULE_AHEAD = 0.5;

    const scheduleLoop = async () => {
      try {
        for await (const wrapped of sink.buffers(startTime, Infinity)) {
          if (signal.aborted) break;
          const { buffer, timestamp } = wrapped;

          if (firstTimestampRef.current === null) {
            firstTimestampRef.current = timestamp;
            wallClockBaseRef.current = ctx.currentTime;
          }

          const bufferWallTime = wallClockBaseRef.current + (timestamp - firstTimestampRef.current);
          const waitMs = (bufferWallTime - SCHEDULE_AHEAD - ctx.currentTime) * 1000;
          if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
          if (signal.aborted) break;

          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(gainNode);
          audioSourceRef.current = source;

          const offsetIntoBuffer = timestamp === firstTimestampRef.current
            ? Math.max(0, startTime - timestamp) : 0;

          if (bufferWallTime < ctx.currentTime) {
            source.start(ctx.currentTime, offsetIntoBuffer + (ctx.currentTime - bufferWallTime));
          } else {
            source.start(Math.max(ctx.currentTime, bufferWallTime), offsetIntoBuffer);
          }
        }
      } catch (e) {
        if (e.name !== "AbortError") console.error("Schedule loop error:", e);
      }
    };

    scheduleLoop();
    videoRef.current?.play();
    onStart();
  }, []);

  const setVolume = (val) => {
    if (gainNodeRef.current) gainNodeRef.current.gain.value = val;
  };

  return {
    audioCtxRef,
    wallClockBaseRef,
    firstTimestampRef,
    stopAudio,
    playAudioTrack,
    setVolume,
  };
}