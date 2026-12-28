"use client";

import { useId } from "react";

/** Trailmeet brand mark — several trails converging on one meeting point. */
export function TrailmeetLogo({ className = "w-6 h-6", title = "Trailmeet" }: { className?: string; title?: string }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className={className} viewBox="0 0 512 512" role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`tm-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5B93FF" />
          <stop offset="0.48" stopColor="#2563EB" />
          <stop offset="1" stopColor="#1E40AF" />
        </linearGradient>
        <linearGradient id={`tm-shine-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.26" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="472" height="472" rx="112" fill={`url(#tm-bg-${uid})`} />
      <rect x="20" y="20" width="472" height="472" rx="112" fill={`url(#tm-shine-${uid})`} />
      <rect x="21" y="21" width="470" height="470" rx="111" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="2" />
      <g fill="none" stroke="#ffffff" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round">
        <path d="M136 122 C 138 198, 196 226, 256 270" />
        <path d="M108 388 C 144 328, 200 306, 256 270" />
        <path d="M378 126 C 344 196, 306 232, 256 270" />
        <path d="M256 270 C 322 304, 368 342, 398 402" />
      </g>
      <circle cx="256" cy="270" r="46" fill="#ffffff" />
      <circle cx="256" cy="270" r="27" fill="#FBBF24" />
      <circle cx="247" cy="261" r="7" fill="#ffffff" fillOpacity="0.75" />
      <circle cx="136" cy="122" r="10" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="108" cy="388" r="10" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="378" cy="126" r="10" fill="#ffffff" fillOpacity="0.9" />
      <circle cx="398" cy="402" r="10" fill="#ffffff" fillOpacity="0.9" />
    </svg>
  );
}
