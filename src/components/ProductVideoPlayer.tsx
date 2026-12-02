import React, { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  RotateCcw,
  ExternalLink,
} from "lucide-react";
import ProductVisual from "./ProductVisual";

interface ProductVideoPlayerProps {
  title: string;
  poster: string;
  alternateImages?: string[];
  fbVideoUrl?: string;
  durationLabel?: string;
  highlights?: string[];
  autoPlay?: boolean;
  compact?: boolean;
}

function parseDurationSeconds(label?: string): number {
  if (!label) return 15;
  const parts = label.split(":").map(Number);
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    return Math.max(8, parts[0] * 60 + parts[1]);
  }
  return 15;
}

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem.toString().padStart(2, "0")}`;
}

export default function ProductVideoPlayer({
  title,
  poster,
  alternateImages = [],
  fbVideoUrl,
  durationLabel = "0:15",
  highlights = [],
  autoPlay = true,
  compact = false,
}: ProductVideoPlayerProps) {
  const totalSeconds = parseDurationSeconds(durationLabel);
  const [mode, setMode] = useState<"preview" | "facebook">("preview");
  const [playing, setPlaying] = useState(autoPlay);
  const [muted, setMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const frames = [poster, ...alternateImages.filter((img) => img && img !== poster)];
  const captions =
    highlights.length > 0
      ? highlights
      : [
          "Close-up craftsmanship & build inspection",
          "Tested for everyday performance in Bangladesh",
          "Verified packaging & doorstep delivery quality",
        ];

  useEffect(() => {
    setElapsed(0);
    setPlaying(autoPlay);
    setMode("preview");
  }, [poster, fbVideoUrl, autoPlay]);

  useEffect(() => {
    if (mode !== "preview" || !playing) return;
    const interval = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 0.1 >= totalSeconds) {
          return 0;
        }
        return prev + 0.1;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [mode, playing, totalSeconds]);

  const progressPct = Math.min(100, (elapsed / totalSeconds) * 100);
  const frameIndex = Math.floor((elapsed / totalSeconds) * frames.length) % frames.length;
  const captionIndex =
    Math.floor((elapsed / totalSeconds) * captions.length) % captions.length;

  const fbEmbedUrl = fbVideoUrl
    ? `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        fbVideoUrl
      )}&show_text=false&width=560`
    : null;

  return (
    <div className="relative w-full h-full bg-zinc-950 text-white overflow-hidden select-none">
      {mode === "facebook" && fbEmbedUrl ? (
        <div className="w-full h-full relative flex items-center justify-center bg-black">
          <iframe
            src={fbEmbedUrl}
            title={`${title} Public Facebook Video`}
            className="w-full h-full border-0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
          />
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
            <button
              type="button"
              onClick={() => setMode("preview")}
              className="pointer-events-auto bg-zinc-900/90 hover:bg-zinc-900 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md border border-white/15 transition-colors"
            >
              Back to Demo Player
            </button>
            <a
              href={fbVideoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto bg-white/95 hover:bg-white text-zinc-900 text-[11px] font-semibold px-2.5 py-1.5 rounded-md inline-flex items-center gap-1 shadow-sm"
            >
              <span>Open on Facebook</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      ) : (
        <>
          {/* Animated Video Frame Canvas */}
          <div
            className="w-full h-full cursor-pointer relative overflow-hidden"
            onClick={() => setPlaying((p) => !p)}
          >
            <div
              className="w-full h-full transition-transform duration-700 ease-out"
              style={{
                transform: playing
                  ? `scale(${1.04 + (progressPct / 100) * 0.08})`
                  : "scale(1.01)",
              }}
            >
              <ProductVisual
                src={frames[frameIndex]}
                alt={title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Contrast Scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/45 pointer-events-none" />

            {/* Top Source Bar */}
            <div
              className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="bg-black/65 backdrop-blur-xs text-white text-[11px] font-semibold px-2.5 py-1 rounded-md tabular-nums">
                Video Preview · {durationLabel}
              </span>

              {fbEmbedUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setMode("facebook");
                  }}
                  className="bg-white/95 hover:bg-white text-zinc-900 text-[11px] font-semibold px-2.5 py-1 rounded-md inline-flex items-center gap-1 shadow-xs transition-colors"
                >
                  <span>Facebook Player</span>
                  <ExternalLink className="w-3 h-3 text-[#F85606]" />
                </button>
              )}
            </div>

            {/* Center Play Button Overlay when paused */}
            {!playing && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-14 h-14 rounded-full bg-[#F85606] text-white flex items-center justify-center shadow-xl">
                  <Play className="w-6 h-6 fill-white ml-0.5" />
                </div>
              </div>
            )}

            {/* Dynamic Feature Caption + Bottom Scrubber Controls */}
            <div
              className="absolute inset-x-0 bottom-0 p-3 sm:p-4 space-y-2 z-10"
              onClick={(e) => e.stopPropagation()}
            >
              {!compact && (
                <p className="text-xs sm:text-sm font-medium text-white/95 line-clamp-1 drop-shadow-xs">
                  {captions[captionIndex]}
                </p>
              )}

              {/* Interactive Progress Scrubber */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? "Pause video" : "Play video"}
                  className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  {playing ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                  )}
                </button>

                <input
                  type="range"
                  min={0}
                  max={totalSeconds}
                  step={0.1}
                  value={elapsed}
                  onChange={(e) => setElapsed(Number(e.target.value))}
                  aria-label="Seek video timeline"
                  className="flex-1 h-1.5 accent-[#F85606] cursor-pointer"
                />

                <span className="text-[11px] font-mono text-white/85 tabular-nums shrink-0">
                  {formatSeconds(elapsed)} / {formatSeconds(totalSeconds)}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setElapsed(0);
                    setPlaying(true);
                  }}
                  aria-label="Replay video"
                  className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? "Unmute video" : "Mute video"}
                  className="w-7 h-7 rounded-md bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  {muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
