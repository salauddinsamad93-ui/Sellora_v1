import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, ExternalLink, Maximize2, Minimize2, Play } from "lucide-react";
import { AppLanguage, getTranslations } from "../utils/i18n";
import ProductVisual from "./ProductVisual";
import { useModalHistoryLayer } from "../lib/navigationStack";

interface ProductVideoPlayerProps {
  title: string;
  poster?: string;
  fbVideoUrl?: string;
  videoUrl?: string;
  durationLabel?: string;
  autoPlay?: boolean;
  language?: AppLanguage;
  /** Kept optional for backwards-compatible callers */
  alternateImages?: string[];
  highlights?: string[];
  compact?: boolean;
}

type ResolvedVideo =
  | {
      kind: "youtube";
      embedUrl: string;
      originalUrl: string;
      isVertical: boolean;
    }
  | {
      kind: "facebook_embed";
      embedUrl: string;
      originalUrl: string;
      isVertical: boolean;
    }
  | {
      kind: "facebook_fallback";
      originalUrl: string;
    }
  | {
      kind: "direct";
      src: string;
      originalUrl: string;
    }
  | {
      kind: "none";
    };

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

function normalizeFacebookUrl(raw: string): string {
  const clean = normalizeExternalUrl(raw);
  try {
    const parsed = new URL(clean);
    if (
      parsed.hostname === "m.facebook.com" ||
      parsed.hostname === "web.facebook.com" ||
      parsed.hostname === "mbasic.facebook.com"
    ) {
      parsed.hostname = "www.facebook.com";
    }
    return parsed.toString();
  } catch {
    return clean;
  }
}

export function resolveProductVideoSource(
  rawUrl?: string,
  autoPlay = true
): ResolvedVideo {
  const clean = (rawUrl || "").trim();
  if (!clean) return { kind: "none" };

  // YouTube (watch?v=, youtu.be/, /shorts/, /embed/, /live/)
  const ytMatch =
    /(?:youtube\.com\/watch\?(?:[^#&]*&)*v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([A-Za-z0-9_-]{6,})/i.exec(
      clean
    );
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1];
    const isVertical = /youtube\.com\/shorts\//i.test(clean);
    return {
      kind: "youtube",
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=${
        autoPlay ? 1 : 0
      }&rel=0&playsinline=1`,
      originalUrl: normalizeExternalUrl(clean),
      isVertical,
    };
  }

  // Facebook & fb.watch
  if (/facebook\.com|fb\.watch/i.test(clean)) {
    const normalizedFb = normalizeFacebookUrl(clean);
    // Unresolvable /share/ links cannot embed via Facebook video plugin
    if (/facebook\.com\/share\//i.test(normalizedFb)) {
      return {
        kind: "facebook_fallback",
        originalUrl: normalizedFb,
      };
    }

    const isVertical = /facebook\.com\/reel\//i.test(normalizedFb);
    return {
      kind: "facebook_embed",
      embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        normalizedFb
      )}&show_text=false&autoplay=${autoPlay ? "true" : "false"}`,
      originalUrl: normalizedFb,
      isVertical,
    };
  }

  // Direct MP4 / WebM / storage video URL
  return {
    kind: "direct",
    src: clean,
    originalUrl: clean,
  };
}

export default function ProductVideoPlayer({
  title,
  poster = "",
  fbVideoUrl,
  videoUrl,
  durationLabel,
  autoPlay = true,
  language = "en",
}: ProductVideoPlayerProps) {
  const t = getTranslations(language);
  const instanceId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isCssFullscreen, setIsCssFullscreen] = useState(false);
  const isFullscreen = isNativeFullscreen || isCssFullscreen;

  const sourceUrl = fbVideoUrl || videoUrl || "";
  const resolved = useMemo(
    () => resolveProductVideoSource(sourceUrl, autoPlay),
    [sourceUrl, autoPlay]
  );

  const exitNativeFullscreenIfActive = useCallback(async () => {
    if (typeof document === "undefined") return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const currentFs = document.fullscreenElement || doc.webkitFullscreenElement;
    if (currentFs && currentFs === wrapperRef.current) {
      try {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // ignore exit errors
      }
    }
  }, []);

  const handlePopCloseFullscreen = useCallback(() => {
    setIsCssFullscreen(false);
    setIsNativeFullscreen(false);
    void exitNativeFullscreenIfActive();
  }, [exitNativeFullscreenIfActive]);

  const { closeLayer: closeFsLayer } = useModalHistoryLayer(
    `video-fullscreen-${instanceId}`,
    isFullscreen,
    handlePopCloseFullscreen,
    { lockBodyScroll: true }
  );

  useEffect(() => {
    const handleFsChange = () => {
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement;
      const activeHere = Boolean(fsEl && fsEl === wrapperRef.current);
      setIsNativeFullscreen((prev) => {
        if (prev && !activeHere) {
          // Native fullscreen exited externally (e.g., ESC key) -> pop history layer if still open
          closeFsLayer();
        }
        return activeHere;
      });
    };

    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("webkitfullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("webkitfullscreenchange", handleFsChange);
    };
  }, [closeFsLayer]);

  const handleToggleFullscreen = async () => {
    if (isFullscreen) {
      closeFsLayer();
      return;
    }

    const el = wrapperRef.current as
      | (HTMLDivElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        })
      | null;

    let enteredNative = false;
    try {
      if (el) {
        if (el.requestFullscreen) {
          await el.requestFullscreen();
          enteredNative = true;
        } else if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen();
          enteredNative = true;
        }
      }
    } catch {
      enteredNative = false;
    }

    if (!enteredNative) {
      setIsCssFullscreen(true);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={
        isCssFullscreen && !isNativeFullscreen
          ? "fixed inset-0 z-[90] bg-black text-white flex flex-col overflow-hidden select-none"
          : "w-full h-full bg-black text-white flex flex-col overflow-hidden select-none"
      }
    >
      {/* Black Aspect-Framed Video Stage */}
      <div className="relative flex-1 min-h-0 w-full bg-black flex items-center justify-center overflow-hidden">
        {isFullscreen && (
          <button
            type="button"
            onClick={closeFsLayer}
            aria-label={t.back}
            className="absolute top-3 left-3 z-30 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        {resolved.kind === "youtube" && (
          <iframe
            key={resolved.embedUrl}
            src={resolved.embedUrl}
            title={`${title} YouTube Video`}
            className={`border-0 bg-black ${
              resolved.isVertical && !isFullscreen
                ? "h-full aspect-[9/16] max-w-full"
                : "w-full h-full"
            }`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        )}

        {resolved.kind === "facebook_embed" && (
          <iframe
            key={resolved.embedUrl}
            src={resolved.embedUrl}
            title={`${title} Facebook Video`}
            className={`border-0 bg-black ${
              resolved.isVertical && !isFullscreen
                ? "h-full aspect-[9/16] max-w-full"
                : "w-full h-full"
            }`}
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            scrolling="no"
          />
        )}

        {resolved.kind === "facebook_fallback" && (
          <div className="relative w-full h-full bg-black flex flex-col items-center justify-center p-4 text-center">
            {poster && (
              <div className="absolute inset-0 opacity-25 pointer-events-none">
                <ProductVisual
                  src={poster}
                  alt={title}
                  className="w-full h-full object-contain"
                />
              </div>
            )}
            <div className="relative z-10 flex flex-col items-center gap-3 max-w-xs">
              <div className="w-12 h-12 rounded-full bg-[#1877F2] text-white flex items-center justify-center shadow-lg">
                <Play className="w-5 h-5 fill-white ml-0.5" />
              </div>
              <a
                href={resolved.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
              >
                <span>{t.watchVideoOnFacebook}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        )}

        {resolved.kind === "direct" && (
          <video
            key={resolved.src}
            src={resolved.src}
            poster={poster || undefined}
            controls
            autoPlay={autoPlay}
            playsInline
            className="w-full h-full object-contain bg-black"
          />
        )}

        {resolved.kind === "none" && (
          <div className="w-full h-full flex items-center justify-center bg-black text-zinc-400 text-xs">
            {poster ? (
              <ProductVisual
                src={poster}
                alt={title}
                className="w-full h-full object-contain"
              />
            ) : (
              <span>Video unavailable</span>
            )}
          </div>
        )}
      </div>

      {/* Bottom Video Control Bar with Full Screen Toggle */}
      <div className="bg-zinc-950 border-t border-white/10 px-3 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-[11px] text-zinc-300">
          <span className="font-semibold text-white truncate">
            {resolved.kind === "youtube"
              ? "YouTube"
              : resolved.kind === "facebook_embed" ||
                resolved.kind === "facebook_fallback"
              ? "Facebook Video"
              : "Product Video"}
          </span>
          {durationLabel && (
            <span className="text-zinc-400 tabular-nums shrink-0">
              · {durationLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          aria-label={isFullscreen ? t.exitFullScreen : t.fullScreen}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.exitFullScreen}</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.fullScreen}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
