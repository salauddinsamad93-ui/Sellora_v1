import React, { useState } from "react";
import { Package } from "lucide-react";

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
}

export default function ProductVisual({ src, alt, className = "" }: ProductVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!src || imgFailed) {
    return (
      <div className={`w-full h-full bg-zinc-100 flex flex-col items-center justify-center text-zinc-400 ${className}`}>
        <Package className="w-8 h-8 mb-1.5" />
        <span className="text-[11px] font-medium text-zinc-500 px-3 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`w-full h-full object-cover ${className}`}
      loading="lazy"
    />
  );
}
