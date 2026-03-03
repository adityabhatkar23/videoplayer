import { registerAc3Decoder } from "@mediabunny/ac3";
import { useState, useRef, useEffect } from "react";
import { Input, ALL_FORMATS, BlobSource } from "mediabunny";
import { 
  Play, Pause, Volume2, VolumeX, Settings, Check, 
  RotateCcw, RotateCw, Maximize, Minimize 
} from "lucide-react";

import { useAudioEngine } from "./useAudioEngine";
import { useAudioSync } from "./useAudioSync";
import { formatTime, createBlobUrl, revokeBlobUrl } from "./utils";

// Fix: Prevent "Audio decoder already registered" by checking first or calling outside
try {
  registerAc3Decoder();
} catch (e) {
  // Already registered
}

export default function VideoPlayer({ file }) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  const audioTracksRef = useRef([]);
  const currentTrackIdxRef = useRef(0);

  const [videoSrc, setVideoSrc] = useState(null); // Changed from "" to null
  const [audioTracks, setAudioTracks] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [status, setStatus] = useState("");

  const { stopAudio, playAudioTrack, setVolume, audioCtxRef, wallClockBaseRef, firstTimestampRef } = useAudioEngine();
  const { startDriftCorrection, stopDriftCorrection } = useAudioSync();

  const progressPercent = duration ? (currentTime / duration) * 100 : 0;

  // --- Core Logic Functions ---
  // Defined early to avoid ReferenceErrors

  const play = async (trackIndex, startTime = 0) => {
    const track = audioTracksRef.current[trackIndex];
    if (!track) return;
    
    await playAudioTrack({
      track,
      startTime,
      volume,
      isMuted,
      videoRef,
      onStart: () => {
        setIsPlaying(true);
        startDriftCorrection({
          videoRef,
          audioCtxRef,
          wallClockBaseRef,
          firstTimestampRef,
          currentTrackIdxRef,
          onResync: (idx, time) => {
            stopAudio();
            play(idx, time);
          },
        });
      },
      onStatus: setStatus,
    });
  };

  const handleTrackSwitch = async (trackIndex) => {
    if (trackIndex === currentTrack) return;
    setCurrentTrack(trackIndex);
    currentTrackIdxRef.current = trackIndex;
    if (isPlaying) {
      stopAudio();
      stopDriftCorrection();
      await play(trackIndex, videoRef.current?.currentTime ?? 0);
    }
    setShowSettings(false);
  };

  const handlePlayPause = async () => {
    if (isPlaying) {
      stopAudio();
      stopDriftCorrection();
      videoRef.current?.pause();
      setIsPlaying(false);
    } else {
      // play is now defined in this scope
      await play(currentTrackIdxRef.current, videoRef.current?.currentTime || 0);
    }
  };

  const handleSkip = async (sec) => {
    if (!videoRef.current) return;
    const newTime = Math.min(Math.max(0, videoRef.current.currentTime + sec), duration);
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    if (isPlaying) {
      stopDriftCorrection();
      await play(currentTrackIdxRef.current, newTime);
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  // --- Effects ---

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === "INPUT") return;
      if (e.code === "Space") { e.preventDefault(); handlePlayPause(); }
      if (e.code === "ArrowRight") { e.preventDefault(); handleSkip(10); }
      if (e.code === "ArrowLeft") { e.preventDefault(); handleSkip(-10); }
      if (e.code === "KeyF") { e.preventDefault(); toggleFullscreen(); }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPlaying, duration, currentTrack, volume, isMuted]);

  useEffect(() => {
    if (!file) return;
    const load = async () => {
      stopAudio();
      stopDriftCorrection();
      setIsPlaying(false);
      
      const url = createBlobUrl(file);
      setVideoSrc(prev => { if(prev) revokeBlobUrl(prev); return url; });

      const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
      const allTracks = await input.getTracks();
      const aTracks = allTracks.filter(t => t.type === "audio");
      const decodableChecks = await Promise.all(aTracks.map(t => t.canDecode()));
      const decodable = aTracks.filter((_, i) => decodableChecks[i]);
      
      audioTracksRef.current = decodable;
      setAudioTracks(decodable.map((t, i) => ({
        index: i,
        label: t.language && t.language !== "und" ? t.language.toUpperCase() : `Track ${i + 1}`,
      })));
    };
    load();
  }, [file]);

  if (!file) return <div className="p-20 text-center text-gray-500">No file loaded</div>;

  return (
    <div 
      ref={containerRef}
      className={`relative w-full mx-auto bg-black overflow-hidden shadow-2xl group transition-all duration-500 ${
        isFullscreen ? 'h-screen w-screen rounded-none' : 'max-w-4xl rounded-2xl'
      }`}
    >
      {/* Fix: Only render video if src exists to prevent console warning */}
      {videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          className="w-full h-full cursor-pointer"
          muted
          onClick={handlePlayPause}
          onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
          onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
        />
      )}

      {/* Controls */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent flex flex-col justify-end p-6 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        
        {/* Seek Bar */}
        <div className="relative w-full h-1.5 bg-white/20 rounded-full mb-6 cursor-pointer">
          <div className="absolute top-0 left-0 h-full bg-red-600 rounded-full" style={{ width: `${progressPercent}%` }} />
          <input
            type="range" min="0" max={duration || 0} step="0.1"
            value={currentTime}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              videoRef.current.currentTime = val;
              setCurrentTime(val);
            }}
            className="absolute -top-2 left-0 w-full h-5 opacity-0 cursor-pointer z-10"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-5">
            <button onClick={handlePlayPause} className="text-white hover:text-red-500 transition-colors">
              {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
            </button>

            {/* Always Visible Volume */}
            <div className="flex items-center gap-3 bg-white/10 px-3 py-2 rounded-xl border border-white/10">
              <button onClick={() => {
                const newMute = !isMuted;
                setIsMuted(newMute);
                setVolume(newMute ? 0 : volume);
              }} className="text-white">
                {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <input
                type="range" min="0" max="1" step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setVolumeState(val);
                  setVolume(val);
                  setIsMuted(val === 0);
                }}
                className="w-20 h-1 bg-white/30 rounded-lg appearance-none cursor-pointer accent-white"
              />
            </div>

            <span className="text-sm font-medium text-gray-200 tabular-nums">
              {formatTime(currentTime)} <span className="text-gray-600 mx-1">/</span> {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
             <button onClick={() => handleSkip(-10)} className="text-white/70 hover:text-white p-2"><RotateCcw size={20}/></button>
             <button onClick={() => handleSkip(10)} className="text-white/70 hover:text-white p-2 mr-2"><RotateCw size={20}/></button>

            {/* Settings Menu */}
            <div className="relative">
              <button 
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-full transition-all ${showSettings ? 'bg-red-600 text-white' : 'text-white hover:bg-white/10'}`}
              >
                <Settings size={22} />
              </button>

              {showSettings && (
                <div className="absolute bottom-full right-0 mb-4 w-56 bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl z-50">
                  <div className="px-4 py-2 border-b border-white/5 text-[10px] font-bold text-gray-500 uppercase">Audio Tracks</div>
                  <div className="p-2 flex flex-col gap-1">
                    {audioTracks.map((t) => (
                      <button
                        key={t.index}
                        onClick={() => handleTrackSwitch(t.index)}
                        className={`flex items-center justify-between px-3 py-2 text-sm rounded-xl ${
                          currentTrack === t.index ? "bg-red-600 text-white" : "text-gray-300 hover:bg-white/5"
                        }`}
                      >
                        {t.label} {currentTrack === t.index && <Check size={14} />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button onClick={toggleFullscreen} className="p-2 text-white hover:bg-white/10 rounded-full">
              {isFullscreen ? <Minimize size={24} /> : <Maximize size={24} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}