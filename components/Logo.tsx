'use client';

import { useId } from 'react';

export interface LogoProps {
  size?: number;
  showText?: boolean;
  showSubtext?: boolean;
  variant?: 'dark' | 'light';
  className?: string;
}

export function Logo({
  size = 32,
  showText = true,
  showSubtext = false,
  variant = 'light',
  className = '',
}: LogoProps) {
  const rawId = useId();
  const gradientId = `primus-diamond-stroke-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isDark = variant === 'dark';

  const ringStroke = isDark ? '#7DD3FC' : '#BAE6FD';
  const ringOpacity = isDark ? 0.7 : 1;
  const diamondGradStart = isDark ? '#E0F2FE' : '#7DD3FC';
  const diamondGradMid = isDark ? '#38BDF8' : '#0EA5E9';
  const diamondGradEnd = isDark ? '#0284C7' : '#0369A1';
  const keyholeCircle = isDark ? '#0EA5E9' : '#0284C7';
  const keyholeStem = isDark ? '#0284C7' : '#0EA5E9';
  const leftArrowColor = isDark ? '#7DD3FC' : '#38BDF8';
  const rightArrowColor = isDark ? '#38BDF8' : '#0284C7';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Primus Private Data Share"
        className="shrink-0"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="12"
            y1="10"
            x2="36"
            y2="38"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor={diamondGradStart} />
            <stop offset="50%" stopColor={diamondGradMid} />
            <stop offset="100%" stopColor={diamondGradEnd} />
          </linearGradient>
        </defs>

        {/* Dashed P2P ring */}
        <circle
          cx="24"
          cy="24"
          r="20"
          fill="none"
          stroke={ringStroke}
          strokeOpacity={ringOpacity}
          strokeWidth="1.5"
          strokeDasharray="3.5 3.5"
        />

        {/* Left P2P share arrow */}
        <path
          d="M11.5 24H4.5M7.2 21.1L4.2 24L7.2 26.9"
          stroke={leftArrowColor}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Right P2P share arrow */}
        <path
          d="M36.5 24H43.5M40.8 21.1L43.8 24L40.8 26.9"
          stroke={rightArrowColor}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Encrypted diamond core */}
        <polygon
          points="24,10 36,24 24,38 12,24"
          fill="#FFFFFF"
          stroke={`url(#${gradientId})`}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />

        {/* Lock keyhole circle */}
        <circle cx="24" cy="22" r="3" fill={keyholeCircle} />

        {/* Lock keyhole stem */}
        <path
          d="M22.7 24.4L22 29.2a1 1 0 0 0 1 1.1h2a1 1 0 0 0 1-1.1l-.7-4.8z"
          fill={keyholeStem}
        />
      </svg>

      {showText && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap">
            <span style={{ color: isDark ? '#FFFFFF' : '#0F172A' }}>Primus</span>{' '}
            <span style={{ color: isDark ? '#7DD3FC' : '#0284C7' }}>Data Share</span>
          </span>
          {showSubtext && (
            <span
              className="mt-1 text-[11px] font-normal tracking-normal whitespace-nowrap"
              style={{
                color: isDark ? 'rgba(186, 230, 253, 0.85)' : '#64748B',
              }}
            >
              Private Data Exchange
            </span>
          )}
        </span>
      )}
    </span>
  );
}
