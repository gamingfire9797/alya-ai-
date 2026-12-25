import React, { useId } from 'react';
import { CompanionCharacter } from '../../types';

interface AlyaBrandLogoProps {
  character?: CompanionCharacter;
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * Precision vector brand emblem for Alya AI & Jarvis.
 * Uses unique SVG gradient/filter IDs per instance to avoid DOM ID collisions.
 */
export const AlyaBrandLogo: React.FC<AlyaBrandLogoProps> = ({
  character = 'alya',
  size = 40,
  showWordmark = false,
  subtitle,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const isJarvis = character === 'jarvis';

  const outerGradId = `alya_outer_${uid}`;
  const innerGradId = `alya_inner_${uid}`;
  const coreGradId = `alya_core_${uid}`;
  const glowId = `alya_glow_${uid}`;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label={isJarvis ? 'Jarvis AI Emblem' : 'Alya AI Emblem'}
          className="w-full h-full drop-shadow-[0_4px_14px_rgba(255,38,159,0.28)]"
        >
          <defs>
            <linearGradient id={outerGradId} x1="12" y1="12" x2="108" y2="108" gradientUnits="userSpaceOnUse">
              {isJarvis ? (
                <>
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#00E5FF" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#FF3B9A" />
                  <stop offset="52%" stopColor="#D946EF" />
                  <stop offset="100%" stopColor="#7C3AED" />
                </>
              )}
            </linearGradient>

            <radialGradient id={innerGradId} cx="50%" cy="35%" r="70%">
              {isJarvis ? (
                <>
                  <stop offset="0%" stopColor="#0F2942" />
                  <stop offset="65%" stopColor="#071324" />
                  <stop offset="100%" stopColor="#030712" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#311048" />
                  <stop offset="65%" stopColor="#170726" />
                  <stop offset="100%" stopColor="#070210" />
                </>
              )}
            </radialGradient>

            <linearGradient id={coreGradId} x1="34" y1="26" x2="86" y2="94" gradientUnits="userSpaceOnUse">
              {isJarvis ? (
                <>
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#A5F3FC" />
                  <stop offset="100%" stopColor="#38BDF8" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="55%" stopColor="#FBCFE8" />
                  <stop offset="100%" stopColor="#F472B6" />
                </>
              )}
            </linearGradient>

            <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Rounded squircle dark housing */}
          <rect
            x="6"
            y="6"
            width="108"
            height="108"
            rx="30"
            fill={`url(#${innerGradId})`}
            stroke={`url(#${outerGradId})`}
            strokeWidth="2.5"
            strokeOpacity="0.85"
          />

          {/* Subtle top glass specular rim */}
          <path
            d="M36 9.5 H84"
            stroke="#FFFFFF"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Precision outer orbital halo */}
          <circle
            cx="60"
            cy="60"
            r="39"
            stroke={`url(#${outerGradId})`}
            strokeWidth="1.5"
            strokeOpacity="0.45"
            strokeDasharray={isJarvis ? '8 5' : '38 8 6 8'}
          />

          {/* Inner secondary orbital ring */}
          <circle
            cx="60"
            cy="60"
            r="30"
            stroke={isJarvis ? '#00E5FF' : '#F472B6'}
            strokeWidth="1.2"
            strokeOpacity="0.32"
          />

          {/* Cardinal precision ticks */}
          <g stroke={isJarvis ? '#7DD3FC' : '#F9A8D4'} strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round">
            <line x1="60" y1="16" x2="60" y2="21" />
            <line x1="60" y1="99" x2="60" y2="104" />
            <line x1="16" y1="60" x2="21" y2="60" />
            <line x1="99" y1="60" x2="104" y2="60" />
          </g>

          {isJarvis ? (
            /* Jarvis Tactical Prism Core */
            <g filter={`url(#${glowId})`}>
              <polygon
                points="60,29 86,44 86,76 60,91 34,76 34,44"
                fill="none"
                stroke={`url(#${outerGradId})`}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M60 36 L77 60 L60 84 L43 60 Z"
                fill={`url(#${coreGradId})`}
                fillOpacity="0.92"
              />
              <circle cx="60" cy="60" r="6.5" fill="#071324" stroke="#F59E0B" strokeWidth="2.2" />
            </g>
          ) : (
            /* Alya Celestial Nova-A Crest */
            <g filter={`url(#${glowId})`}>
              {/* Sweeping orbital ribbon */}
              <path
                d="M27 72 C39 88, 79 88, 93 48"
                stroke={`url(#${outerGradId})`}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeOpacity="0.88"
              />
              {/* 4-point celestial star silhouette integrated into geometric A crest */}
              <path
                d="M60 27 L79 82 L69.5 82 L60 53.5 L50.5 82 L41 82 Z"
                fill={`url(#${coreGradId})`}
              />
              {/* Radiant 4-point star at the apex */}
              <path
                d="M60 22 C62.2 31.5 64.5 33.8 74 36 C64.5 38.2 62.2 40.5 60 50 C57.8 40.5 55.5 38.2 46 36 C55.5 33.8 57.8 31.5 60 22 Z"
                fill="#FFFFFF"
              />
              {/* Inner luminous crossbar jewel */}
              <path
                d="M52 67.5 L60 63 L68 67.5 L60 72 Z"
                fill={isJarvis ? '#F59E0B' : '#38BDF8'}
              />
            </g>
          )}

          {/* Orbital satellite dot */}
          <circle
            cx={isJarvis ? '88' : '90'}
            cy={isJarvis ? '34' : '36'}
            r="3.4"
            fill={isJarvis ? '#F59E0B' : '#38BDF8'}
          />
        </svg>
      </div>

      {showWordmark && (
        <div className="flex flex-col leading-none text-left min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-comfortaa font-extrabold tracking-tight text-base sm:text-lg bg-clip-text text-transparent ${
                isJarvis
                  ? 'bg-gradient-to-r from-cyan-200 via-sky-300 to-amber-300'
                  : 'bg-gradient-to-r from-white via-pink-200 to-purple-300'
              }`}
            >
              {isJarvis ? 'Jarvis' : 'Alya'}
            </span>
            <span
              className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border ${
                isJarvis
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30'
                  : 'bg-pink-500/15 text-pink-300 border-pink-400/30'
              }`}
            >
              AI
            </span>
          </div>
          {subtitle && (
            <span className="text-[10px] text-slate-400 font-quicksand mt-0.5 truncate">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
