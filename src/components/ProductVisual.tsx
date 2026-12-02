import React, { useState } from "react";
import { Package } from "lucide-react";

interface ProductVisualProps {
  src?: string;
  alt: string;
  className?: string;
}

function StudioVectorArtwork({ variant }: { variant: string }) {
  switch (variant) {
    case "shirt-sky":
    case "shirt-navy":
    case "shirt-oxford":
    case "shirt-linen": {
      const palette =
        variant === "shirt-sky"
          ? { bg: "#EEF3F7", body: "#93C5FD", shadow: "#60A5FA", collar: "#DBEAFE", accent: "#1E3A8A" }
          : variant === "shirt-navy"
          ? { bg: "#ECEFF4", body: "#1E293B", shadow: "#0F172A", collar: "#334155", accent: "#94A3B8" }
          : variant === "shirt-oxford"
          ? { bg: "#F2F1EC", body: "#5C6B57", shadow: "#43503F", collar: "#74856E", accent: "#D6D3CD" }
          : { bg: "#F5F2EB", body: "#E7E2D8", shadow: "#D4CEC2", collar: "#F4F1EA", accent: "#57534E" };
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill={palette.bg} />
          <ellipse cx="200" cy="252" rx="110" ry="14" fill="#000000" fillOpacity="0.06" />
          <g transform="translate(88, 36)">
            <path
              d="M54 24 L92 10 L132 10 L170 24 L216 74 L182 106 L160 88 L160 212 L64 212 L64 88 L42 106 L8 74 Z"
              fill={palette.body}
              stroke={palette.shadow}
              strokeWidth="2"
            />
            {variant === "shirt-oxford" && (
              <g stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1">
                <line x1="80" y1="30" x2="80" y2="210" />
                <line x1="100" y1="30" x2="100" y2="210" />
                <line x1="120" y1="30" x2="120" y2="210" />
                <line x1="140" y1="30" x2="140" y2="210" />
                <line x1="65" y1="75" x2="159" y2="75" />
                <line x1="65" y1="115" x2="159" y2="115" />
                <line x1="65" y1="155" x2="159" y2="155" />
                <line x1="65" y1="195" x2="159" y2="195" />
              </g>
            )}
            <path
              d={
                variant === "shirt-linen"
                  ? "M92 10 Q112 22 132 10 L132 24 Q112 34 92 24 Z"
                  : "M92 10 L112 40 L132 10 L144 28 L112 46 L80 28 Z"
              }
              fill={palette.collar}
              stroke={palette.shadow}
              strokeWidth="1.5"
            />
            <line x1="112" y1="44" x2="112" y2="210" stroke={palette.shadow} strokeWidth="2" />
            {[74, 108, 142, 176].map((cy) => (
              <circle key={cy} cx="112" cy={cy} r="3" fill={palette.accent} />
            ))}
            <rect
              x="126"
              y="76"
              width="24"
              height="28"
              rx="2"
              fill={palette.collar}
              fillOpacity="0.55"
              stroke={palette.shadow}
              strokeWidth="1.2"
            />
          </g>
        </svg>
      );
    }

    case "fan-table":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Portable Table Charger Fan">
          <rect width="400" height="300" fill="#F1F3F2" />
          <ellipse cx="200" cy="264" rx="88" ry="12" fill="#000000" fillOpacity="0.08" />
          <rect x="136" y="238" width="128" height="22" rx="11" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
          <circle cx="182" cy="249" r="3" fill="#059669" />
          <circle cx="194" cy="249" r="3" fill="#059669" />
          <circle cx="206" cy="249" r="3" fill="#059669" />
          <circle cx="218" cy="249" r="3" fill="#D4D4D8" />
          <rect x="193" y="162" width="14" height="78" rx="6" fill="#E4E4E7" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="200" cy="112" r="76" fill="#FFFFFF" stroke="#52525B" strokeWidth="3.5" />
          <circle cx="200" cy="112" r="65" fill="#F4F4F5" stroke="#A1A1AA" strokeWidth="1.5" />
          <g fill="#3F3F46" fillOpacity="0.82">
            <ellipse cx="200" cy="76" rx="14" ry="30" />
            <ellipse cx="231" cy="130" rx="14" ry="30" transform="rotate(120 231 130)" />
            <ellipse cx="169" cy="130" rx="14" ry="30" transform="rotate(240 169 130)" />
          </g>
          <circle cx="200" cy="112" r="16" fill="#FFFFFF" stroke="#52525B" strokeWidth="2.5" />
          <circle cx="200" cy="112" r="5" fill="#059669" />
        </svg>
      );

    case "stabilizer":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Digital Voltage Stabilizer">
          <rect width="400" height="300" fill="#EFF1F3" />
          <ellipse cx="200" cy="248" rx="124" ry="13" fill="#000000" fillOpacity="0.08" />
          <rect x="86" y="74" width="228" height="164" rx="14" fill="#18181B" />
          <rect x="96" y="84" width="208" height="144" rx="10" fill="#27272A" />
          <rect x="116" y="106" width="84" height="50" rx="6" fill="#09090B" stroke="#3F3F46" strokeWidth="1.5" />
          <text x="158" y="139" textAnchor="middle" fill="#10B981" fontFamily="monospace" fontSize="22" fontWeight="700">220V</text>
          <rect x="214" y="106" width="70" height="50" rx="6" fill="#09090B" stroke="#3F3F46" strokeWidth="1.5" />
          <text x="249" y="138" textAnchor="middle" fill="#E4E4E7" fontFamily="monospace" fontSize="18" fontWeight="600">AUTO</text>
          <circle cx="132" cy="192" r="7" fill="#10B981" />
          <circle cx="158" cy="192" r="7" fill="#F59E0B" fillOpacity="0.45" />
          <rect x="218" y="182" width="66" height="22" rx="4" fill="#3F3F46" />
          <circle cx="234" cy="193" r="4" fill="#A1A1AA" />
          <circle cx="251" cy="193" r="4" fill="#A1A1AA" />
          <circle cx="268" cy="193" r="4" fill="#A1A1AA" />
        </svg>
      );

    case "kettle":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Double-Wall Electric Kettle">
          <rect width="400" height="300" fill="#F3F2EE" />
          <ellipse cx="196" cy="256" rx="92" ry="12" fill="#000000" fillOpacity="0.08" />
          <rect x="122" y="236" width="148" height="16" rx="6" fill="#27272A" />
          <path d="M138 90 L254 90 L264 236 L128 236 Z" fill="#18181B" />
          <path d="M138 90 L114 94 L134 122 Z" fill="#18181B" />
          <rect x="136" y="74" width="120" height="18" rx="7" fill="#3F3F46" />
          <rect x="166" y="64" width="60" height="10" rx="4" fill="#52525B" />
          <path
            d="M254 108 C294 108 298 196 260 206"
            fill="none"
            stroke="#27272A"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <rect x="148" y="106" width="12" height="114" rx="6" fill="#FFFFFF" fillOpacity="0.08" />
          <circle cx="196" cy="212" r="4" fill="#10B981" />
        </svg>
      );

    case "bp-monitor":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Digital Blood Pressure Monitor">
          <rect width="400" height="300" fill="#EEF2F3" />
          <ellipse cx="180" cy="250" rx="108" ry="12" fill="#000000" fillOpacity="0.07" />
          <path d="M250 164 C308 164 316 118 286 92" fill="none" stroke="#52525B" strokeWidth="8" strokeLinecap="round" />
          <rect x="266" y="68" width="62" height="96" rx="10" fill="#3F3F46" />
          <rect x="274" y="84" width="46" height="64" rx="4" fill="#52525B" />
          <rect x="92" y="66" width="166" height="176" rx="20" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
          <rect x="112" y="88" width="126" height="94" rx="10" fill="#E6F4EE" stroke="#A7F3D0" strokeWidth="1.5" />
          <text x="175" y="128" textAnchor="middle" fill="#064E3B" fontFamily="monospace" fontSize="28" fontWeight="700">120/78</text>
          <text x="175" y="156" textAnchor="middle" fill="#047857" fontFamily="monospace" fontSize="14" fontWeight="600">PULSE 72</text>
          <circle cx="175" cy="212" r="16" fill="#047857" />
          <rect x="169" y="206" width="12" height="12" rx="2" fill="#FFFFFF" />
        </svg>
      );

    case "backpack":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Water-Resistant Laptop Backpack">
          <rect width="400" height="300" fill="#F1F2F4" />
          <ellipse cx="200" cy="264" rx="88" ry="12" fill="#000000" fillOpacity="0.08" />
          <path d="M174 52 C174 30 226 30 226 52" fill="none" stroke="#27272A" strokeWidth="8" strokeLinecap="round" />
          <rect x="122" y="54" width="156" height="202" rx="34" fill="#27272A" />
          <rect x="134" y="68" width="132" height="174" rx="24" fill="#3F3F46" />
          <line x1="142" y1="142" x2="258" y2="142" stroke="#18181B" strokeWidth="4" />
          <rect x="230" y="135" width="14" height="14" rx="3" fill="#A1A1AA" />
          <rect x="150" y="158" width="100" height="68" rx="12" fill="#27272A" />
          <rect x="182" y="96" width="36" height="8" rx="4" fill="#10B981" />
        </svg>
      );

    case "rc-car":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="4WD Rechargeable RC Stunt Car">
          <rect width="400" height="300" fill="#F2F3F0" />
          <ellipse cx="200" cy="236" rx="132" ry="14" fill="#000000" fillOpacity="0.09" />
          <path d="M96 174 L132 126 L256 126 L306 168 L306 196 L96 196 Z" fill="#047857" />
          <path d="M148 134 L236 134 L256 160 L132 160 Z" fill="#18181B" />
          <rect x="92" y="168" width="16" height="14" rx="4" fill="#FBBF24" />
          <circle cx="136" cy="202" r="34" fill="#18181B" />
          <circle cx="136" cy="202" r="16" fill="#52525B" />
          <circle cx="136" cy="202" r="6" fill="#10B981" />
          <circle cx="268" cy="202" r="34" fill="#18181B" />
          <circle cx="268" cy="202" r="16" fill="#52525B" />
          <circle cx="268" cy="202" r="6" fill="#10B981" />
        </svg>
      );

    default:
      return (
        <div className="w-full h-full bg-zinc-100 flex flex-col items-center justify-center text-zinc-400 p-4">
          <Package className="w-10 h-10 mb-2" />
          <span className="text-xs font-medium text-zinc-500 text-center">Product Preview</span>
        </div>
      );
  }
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

  if (src.startsWith("svg:")) {
    return (
      <div className={`w-full h-full overflow-hidden ${className}`}>
        <StudioVectorArtwork variant={src.slice(4)} />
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
