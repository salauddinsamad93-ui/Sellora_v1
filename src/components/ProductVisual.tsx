import React, { useState, useEffect } from "react";
import { Package } from "lucide-react";

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
}

export default function ProductVisual({
  src,
  alt,
  className = "",
}: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanSrc = typeof src === "string" ? src.trim() : "";

  useEffect(() => {
    setImgFailed(false);
  }, [cleanSrc]);

  if (!cleanSrc || imgFailed) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-zinc-100 via-zinc-50 to-zinc-200/70 flex flex-col items-center justify-center text-zinc-400 p-2 ${className}`}
      >
        <Package className="w-7 h-7 mb-1 text-zinc-400/90" />
        <span className="text-[11px] font-medium text-zinc-500 px-2 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setImgFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
