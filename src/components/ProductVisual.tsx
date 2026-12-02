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
    case "shirt-linen":
    case "shirt-polo":
    case "shirt-panjabi": {
      const palette =
        variant === "shirt-sky"
          ? { bg: "#EEF3F7", body: "#93C5FD", shadow: "#60A5FA", collar: "#DBEAFE", accent: "#1E3A8A" }
          : variant === "shirt-navy"
          ? { bg: "#ECEFF4", body: "#1E293B", shadow: "#0F172A", collar: "#334155", accent: "#94A3B8" }
          : variant === "shirt-oxford"
          ? { bg: "#F2F1EC", body: "#5C6B57", shadow: "#43503F", collar: "#74856E", accent: "#D6D3CD" }
          : variant === "shirt-polo"
          ? { bg: "#F4F1EE", body: "#9F1239", shadow: "#881337", collar: "#BE123C", accent: "#FDA4AF" }
          : variant === "shirt-panjabi"
          ? { bg: "#F5F2EB", body: "#D6C5A9", shadow: "#B6A180", collar: "#E7DAC4", accent: "#78350F" }
          : { bg: "#F5F2EB", body: "#E7E2D8", shadow: "#D4CEC2", collar: "#F4F1EA", accent: "#57534E" };
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill={palette.bg} />
          <ellipse cx="200" cy="256" rx="110" ry="13" fill="#000000" fillOpacity="0.06" />
          <g transform="translate(88, 32)">
            <path
              d="M54 24 L92 10 L132 10 L170 24 L216 74 L182 106 L160 88 L160 218 L64 218 L64 88 L42 106 L8 74 Z"
              fill={palette.body}
              stroke={palette.shadow}
              strokeWidth="2"
            />
            {variant === "shirt-oxford" && (
              <g stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1">
                <line x1="80" y1="30" x2="80" y2="216" />
                <line x1="100" y1="30" x2="100" y2="216" />
                <line x1="120" y1="30" x2="120" y2="216" />
                <line x1="140" y1="30" x2="140" y2="216" />
                <line x1="65" y1="75" x2="159" y2="75" />
                <line x1="65" y1="115" x2="159" y2="115" />
                <line x1="65" y1="155" x2="159" y2="155" />
                <line x1="65" y1="195" x2="159" y2="195" />
              </g>
            )}
            <path
              d={
                variant === "shirt-linen" || variant === "shirt-panjabi"
                  ? "M92 10 Q112 22 132 10 L132 24 Q112 34 92 24 Z"
                  : "M92 10 L112 40 L132 10 L144 28 L112 46 L80 28 Z"
              }
              fill={palette.collar}
              stroke={palette.shadow}
              strokeWidth="1.5"
            />
            <line
              x1="112"
              y1="44"
              x2="112"
              y2={variant === "shirt-polo" || variant === "shirt-panjabi" ? 112 : 216}
              stroke={palette.shadow}
              strokeWidth="2"
            />
            {(variant === "shirt-polo" || variant === "shirt-panjabi"
              ? [64, 84, 104]
              : [74, 108, 142, 176]
            ).map((cy) => (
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
    case "fan-mini":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label="Rechargeable Charger Fan">
          <rect width="400" height="300" fill={variant === "fan-mini" ? "#EFF4F5" : "#F1F3F2"} />
          <ellipse cx="200" cy="264" rx="88" ry="12" fill="#000000" fillOpacity="0.08" />
          <rect x="136" y="238" width="128" height="22" rx="11" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
          <circle cx="182" cy="249" r="3" fill="#F85606" />
          <circle cx="194" cy="249" r="3" fill="#F85606" />
          <circle cx="206" cy="249" r="3" fill="#F85606" />
          <circle cx="218" cy="249" r="3" fill="#D4D4D8" />
          <rect x="193" y="162" width="14" height="78" rx="6" fill="#E4E4E7" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="200" cy="112" r={variant === "fan-mini" ? 64 : 76} fill="#FFFFFF" stroke="#52525B" strokeWidth="3.5" />
          <circle cx="200" cy="112" r={variant === "fan-mini" ? 54 : 65} fill="#F4F4F5" stroke="#A1A1AA" strokeWidth="1.5" />
          <g fill={variant === "fan-mini" ? "#0F766E" : "#3F3F46"} fillOpacity="0.82">
            <ellipse cx="200" cy="78" rx="13" ry="28" />
            <ellipse cx="229" cy="128" rx="13" ry="28" transform="rotate(120 229 128)" />
            <ellipse cx="171" cy="128" rx="13" ry="28" transform="rotate(240 171 128)" />
          </g>
          <circle cx="200" cy="112" r="15" fill="#FFFFFF" stroke="#52525B" strokeWidth="2.5" />
          <circle cx="200" cy="112" r="5" fill="#F85606" />
        </svg>
      );

    case "stabilizer":
    case "iron":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill="#EFF1F3" />
          <ellipse cx="200" cy="248" rx="124" ry="13" fill="#000000" fillOpacity="0.08" />
          {variant === "iron" ? (
            <g>
              <path d="M88 214 L310 214 L296 232 L82 232 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
              <path d="M90 214 C118 142 198 118 296 154 L308 214 Z" fill="#18181B" />
              <path d="M142 146 C182 110 256 106 292 142" fill="none" stroke="#F85606" strokeWidth="14" strokeLinecap="round" />
              <circle cx="224" cy="182" r="16" fill="#27272A" stroke="#71717A" strokeWidth="2" />
            </g>
          ) : (
            <g>
              <rect x="86" y="74" width="228" height="164" rx="14" fill="#18181B" />
              <rect x="96" y="84" width="208" height="144" rx="10" fill="#27272A" />
              <rect x="116" y="106" width="84" height="50" rx="6" fill="#09090B" stroke="#3F3F46" strokeWidth="1.5" />
              <text x="158" y="139" textAnchor="middle" fill="#10B981" fontFamily="monospace" fontSize="22" fontWeight="700">220V</text>
              <rect x="214" y="106" width="70" height="50" rx="6" fill="#09090B" stroke="#3F3F46" strokeWidth="1.5" />
              <text x="249" y="138" textAnchor="middle" fill="#E4E4E7" fontFamily="monospace" fontSize="18" fontWeight="600">AUTO</text>
              <circle cx="132" cy="192" r="7" fill="#10B981" />
              <circle cx="158" cy="192" r="7" fill="#F85606" />
              <rect x="218" y="182" width="66" height="22" rx="4" fill="#3F3F46" />
            </g>
          )}
        </svg>
      );

    case "kettle":
    case "rice-cooker":
    case "induction":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill="#F3F2EE" />
          <ellipse cx="200" cy="256" rx="96" ry="12" fill="#000000" fillOpacity="0.08" />
          {variant === "rice-cooker" ? (
            <g>
              <rect x="108" y="108" width="184" height="136" rx="22" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2.5" />
              <path d="M112 108 C112 72 288 72 288 108 Z" fill="#E4E4E7" stroke="#CBD5E1" strokeWidth="2" />
              <rect x="172" y="64" width="56" height="14" rx="7" fill="#27272A" />
              <rect x="148" y="156" width="104" height="44" rx="8" fill="#18181B" />
              <circle cx="176" cy="178" r="6" fill="#F85606" />
              <circle cx="224" cy="178" r="6" fill="#10B981" />
            </g>
          ) : variant === "induction" ? (
            <g>
              <rect x="78" y="96" width="244" height="142" rx="14" fill="#18181B" />
              <rect x="90" y="106" width="220" height="118" rx="8" fill="#27272A" />
              <circle cx="200" cy="158" r="46" fill="none" stroke="#F85606" strokeWidth="2.5" strokeDasharray="6 4" />
              <circle cx="200" cy="158" r="26" fill="none" stroke="#71717A" strokeWidth="1.5" />
              <rect x="134" y="210" width="132" height="12" rx="4" fill="#09090B" />
            </g>
          ) : (
            <g>
              <rect x="122" y="236" width="148" height="16" rx="6" fill="#27272A" />
              <path d="M138 90 L254 90 L264 236 L128 236 Z" fill="#18181B" />
              <path d="M138 90 L114 94 L134 122 Z" fill="#18181B" />
              <rect x="136" y="74" width="120" height="18" rx="7" fill="#3F3F46" />
              <rect x="166" y="64" width="60" height="10" rx="4" fill="#52525B" />
              <path d="M254 108 C294 108 298 196 260 206" fill="none" stroke="#27272A" strokeWidth="16" strokeLinecap="round" />
              <circle cx="196" cy="212" r="4" fill="#F85606" />
            </g>
          )}
        </svg>
      );

    case "bp-monitor":
    case "scale":
    case "massage-gun":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill="#EEF2F3" />
          <ellipse cx="200" cy="250" rx="108" ry="12" fill="#000000" fillOpacity="0.07" />
          {variant === "scale" ? (
            <g>
              <rect x="86" y="70" width="228" height="172" rx="20" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
              <rect x="148" y="92" width="104" height="38" rx="6" fill="#18181B" />
              <text x="200" y="118" textAnchor="middle" fill="#FFFFFF" fontFamily="monospace" fontSize="20" fontWeight="700">64.2 kg</text>
              <circle cx="144" cy="184" r="24" fill="#F4F4F5" stroke="#D4D4D8" strokeWidth="2" />
              <circle cx="256" cy="184" r="24" fill="#F4F4F5" stroke="#D4D4D8" strokeWidth="2" />
            </g>
          ) : variant === "massage-gun" ? (
            <g>
              <rect x="140" y="74" width="146" height="62" rx="22" fill="#18181B" />
              <rect x="108" y="94" width="38" height="22" rx="6" fill="#52525B" />
              <circle cx="102" cy="105" r="22" fill="#F85606" />
              <rect x="196" y="128" width="46" height="114" rx="16" fill="#27272A" />
              <circle cx="252" cy="105" r="10" fill="#10B981" />
            </g>
          ) : (
            <g>
              <path d="M250 164 C308 164 316 118 286 92" fill="none" stroke="#52525B" strokeWidth="8" strokeLinecap="round" />
              <rect x="266" y="68" width="62" height="96" rx="10" fill="#3F3F46" />
              <rect x="92" y="66" width="166" height="176" rx="20" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
              <rect x="112" y="88" width="126" height="94" rx="10" fill="#E6F4EE" stroke="#A7F3D0" strokeWidth="1.5" />
              <text x="175" y="128" textAnchor="middle" fill="#064E3B" fontFamily="monospace" fontSize="28" fontWeight="700">120/78</text>
              <text x="175" y="156" textAnchor="middle" fill="#047857" fontFamily="monospace" fontSize="14" fontWeight="600">PULSE 72</text>
              <circle cx="175" cy="212" r="16" fill="#F85606" />
            </g>
          )}
        </svg>
      );

    case "backpack":
    case "calculator":
    case "notebook-set":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill="#F1F2F4" />
          <ellipse cx="200" cy="262" rx="88" ry="12" fill="#000000" fillOpacity="0.08" />
          {variant === "calculator" ? (
            <g>
              <rect x="128" y="44" width="144" height="212" rx="16" fill="#1E293B" />
              <rect x="144" y="62" width="112" height="44" rx="6" fill="#D1FAE5" />
              <text x="246" y="92" textAnchor="end" fill="#064E3B" fontFamily="monospace" fontSize="18" fontWeight="700">sin(45°)</text>
              {[124, 154, 184, 214].map((y) =>
                [146, 174, 202, 230].map((x) => (
                  <rect
                    key={`${x}-${y}`}
                    x={x}
                    y={y}
                    width="22"
                    height="20"
                    rx="4"
                    fill={x === 230 && y === 214 ? "#F85606" : "#334155"}
                  />
                ))
              )}
            </g>
          ) : variant === "notebook-set" ? (
            <g>
              <rect x="108" y="64" width="144" height="184" rx="10" fill="#1E3A8A" />
              <rect x="132" y="54" width="144" height="184" rx="10" fill="#0F766E" />
              <rect x="156" y="44" width="144" height="184" rx="10" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="2" />
              <line x1="180" y1="90" x2="276" y2="90" stroke="#E4E4E7" strokeWidth="3" />
              <line x1="180" y1="114" x2="276" y2="114" stroke="#E4E4E7" strokeWidth="3" />
              <line x1="180" y1="138" x2="252" y2="138" stroke="#E4E4E7" strokeWidth="3" />
              <rect x="156" y="44" width="14" height="184" rx="4" fill="#F85606" />
            </g>
          ) : (
            <g>
              <path d="M174 52 C174 30 226 30 226 52" fill="none" stroke="#27272A" strokeWidth="8" strokeLinecap="round" />
              <rect x="122" y="54" width="156" height="202" rx="34" fill="#27272A" />
              <rect x="134" y="68" width="132" height="174" rx="24" fill="#3F3F46" />
              <line x1="142" y1="142" x2="258" y2="142" stroke="#18181B" strokeWidth="4" />
              <rect x="150" y="158" width="100" height="68" rx="12" fill="#27272A" />
              <rect x="182" y="96" width="36" height="8" rx="4" fill="#F85606" />
            </g>
          )}
        </svg>
      );

    case "rc-car":
    case "blocks-set":
    case "kids-tent":
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" role="img" aria-label={variant}>
          <rect width="400" height="300" fill="#F2F3F0" />
          <ellipse cx="200" cy="242" rx="126" ry="13" fill="#000000" fillOpacity="0.08" />
          {variant === "blocks-set" ? (
            <g>
              <rect x="96" y="168" width="96" height="64" rx="8" fill="#F85606" />
              <rect x="206" y="168" width="96" height="64" rx="8" fill="#0284C7" />
              <rect x="150" y="98" width="96" height="64" rx="8" fill="#F59E0B" />
              <rect x="114" y="156" width="24" height="12" rx="3" fill="#EA580C" />
              <rect x="152" y="156" width="24" height="12" rx="3" fill="#EA580C" />
              <rect x="168" y="86" width="24" height="12" rx="3" fill="#D97706" />
              <rect x="206" y="86" width="24" height="12" rx="3" fill="#D97706" />
            </g>
          ) : variant === "kids-tent" ? (
            <g>
              <polygon points="200,52 96,232 304,232" fill="#0EA5E9" />
              <polygon points="200,52 150,232 250,232" fill="#0284C7" />
              <polygon points="200,120 166,232 234,232" fill="#1E293B" />
              <circle cx="200" cy="52" r="10" fill="#F85606" />
            </g>
          ) : (
            <g>
              <path d="M96 174 L132 126 L256 126 L306 168 L306 196 L96 196 Z" fill="#F85606" />
              <path d="M148 134 L236 134 L256 160 L132 160 Z" fill="#18181B" />
              <rect x="92" y="168" width="16" height="14" rx="4" fill="#FBBF24" />
              <circle cx="136" cy="202" r="34" fill="#18181B" />
              <circle cx="136" cy="202" r="16" fill="#52525B" />
              <circle cx="268" cy="202" r="34" fill="#18181B" />
              <circle cx="268" cy="202" r="16" fill="#52525B" />
            </g>
          )}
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
