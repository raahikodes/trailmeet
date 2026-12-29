"use client";

import { useId } from "react";

/**
 * Trailmeet brand mark — two orbital relay rings whose overlap glows mint,
 * symbolising agent routes meeting at a single relay point.
 */
export function TrailmeetLogo({ className = "w-6 h-6", title = "Trailmeet" }: { className?: string; title?: string }) {
  const raw = useId().replace(/:/g, "");
  const id = (name: string) => `${name}-${raw}`;
  const url = (name: string) => `url(#${id(name)})`;
  return (
    <svg className={className} viewBox="0 0 1024 1024" role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id("tm-bg")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#171E29" />
          <stop offset="0.55" stopColor="#0D121A" />
          <stop offset="1" stopColor="#070A0F" />
        </linearGradient>
        <radialGradient id={id("tm-halo")} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#1A7E74" stopOpacity="0.16" />
          <stop offset="0.52" stopColor="#125450" stopOpacity="0.08" />
          <stop offset="1" stopColor="#0B1B1F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("tm-silver")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D2DDEB" />
          <stop offset="0.28" stopColor="#A6B7C9" />
          <stop offset="0.55" stopColor="#788A9C" />
          <stop offset="0.8" stopColor="#4C5D6C" />
          <stop offset="1" stopColor="#3A4A57" />
        </linearGradient>
        <linearGradient id={id("tm-mint")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9FFDEA" />
          <stop offset="0.4" stopColor="#82FEDB" />
          <stop offset="0.75" stopColor="#77F0D7" />
          <stop offset="1" stopColor="#6ADEC7" />
        </linearGradient>
        <filter id={id("tm-bloom")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
        <filter id={id("tm-bloom-soft")} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <clipPath id={id("tm-lens")}>
          <path d="M 512 326.59 A 222 222 0 0 0 512 701.41 A 222 222 0 0 0 512 326.59 Z" />
        </clipPath>
      </defs>

      <rect x="40" y="40" width="944" height="944" rx="224" fill={url("tm-bg")} />
      <ellipse cx="512" cy="514" rx="345" ry="330" fill={url("tm-halo")} />

      {/* twin orbital relay rings */}
      <g fill="none" stroke={url("tm-silver")} strokeWidth="31">
        <circle cx="393" cy="514" r="206.5" />
        <circle cx="631" cy="514" r="206.5" />
      </g>

      {/* glowing mint relay where the orbits overlap */}
      <g clipPath={url("tm-lens")} fill="none" stroke={url("tm-mint")} strokeWidth="31">
        <g filter={url("tm-bloom")} opacity="0.95">
          <circle cx="393" cy="514" r="206.5" />
          <circle cx="631" cy="514" r="206.5" />
        </g>
        <g filter={url("tm-bloom-soft")} opacity="0.85">
          <circle cx="393" cy="514" r="206.5" />
          <circle cx="631" cy="514" r="206.5" />
        </g>
        <circle cx="393" cy="514" r="206.5" />
        <circle cx="631" cy="514" r="206.5" />
      </g>
    </svg>
  );
}
