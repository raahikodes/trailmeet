"use client";

import { useId } from "react";

/**
 * Trailmeet brand mark — an abstract "A" (agent) built from winding trails that meet at
 * an amber agent spark, with fork nodes marking where each route begins.
 */
export function TrailmeetLogo({ className = "w-6 h-6", title = "Trailmeet" }: { className?: string; title?: string }) {
  const raw = useId().replace(/:/g, "");
  const id = (name: string) => `${name}-${raw}`;
  const url = (name: string) => `url(#${id(name)})`;
  return (
    <svg className={className} viewBox="0 0 512 512" role="img" aria-label={title} xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={id("tm-bg")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4C8DFF" />
          <stop offset="0.48" stopColor="#1D4ED8" />
          <stop offset="1" stopColor="#0F2A7A" />
        </linearGradient>
        <radialGradient id={id("tm-glow")} cx="0.74" cy="0.18" r="0.72">
          <stop offset="0" stopColor="#7DD3FC" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#3B82F6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("tm-shine")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("tm-trail")} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#DBEAFE" />
          <stop offset="0.55" stopColor="#ffffff" />
          <stop offset="1" stopColor="#93C5FD" />
        </linearGradient>
        <linearGradient id={id("tm-spark")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FEF3C7" />
          <stop offset="0.48" stopColor="#FBBF24" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={id("tm-spark-glow")} x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="3.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="20" y="20" width="472" height="472" rx="112" fill={url("tm-bg")} />
      <rect x="20" y="20" width="472" height="472" rx="112" fill={url("tm-glow")} />
      <rect x="20" y="20" width="472" height="472" rx="112" fill={url("tm-shine")} />
      <rect x="21" y="21" width="470" height="470" rx="111" fill="none" stroke="#ffffff" strokeOpacity="0.24" strokeWidth="2" />

      {/* faint agent-node constellation accents */}
      <g fill="#BFDBFE" fillOpacity="0.42">
        <circle cx="96" cy="142" r="7" />
        <circle cx="420" cy="372" r="7" />
        <circle cx="410" cy="128" r="4.5" />
      </g>
      <g stroke="#BFDBFE" strokeOpacity="0.22" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 13">
        <path d="M100 154 L118 216" />
        <path d="M410 356 L398 304" />
      </g>

      {/* trails form an abstract A: two climbing routes + a winding crossing trail */}
      <g fill="none" stroke={url("tm-trail")} strokeWidth="34" strokeLinecap="round" strokeLinejoin="round">
        <path d="M124 410 C 142 334, 184 222, 244 132" />
        <path d="M388 410 C 370 334, 328 222, 268 132" />
        <path d="M157 318 C 196 307, 224 335, 256 323 C 290 311, 320 327, 355 314" />
      </g>

      {/* fork / foot nodes */}
      <g fill="#FFFFFF">
        <circle cx="124" cy="410" r="17" />
        <circle cx="388" cy="410" r="17" />
      </g>
      <g fill="#60A5FA">
        <circle cx="124" cy="410" r="8" />
        <circle cx="388" cy="410" r="8" />
      </g>

      {/* crossing trail waypoint + amber agent spark at the meeting point */}
      <circle cx="256" cy="323" r="13" fill="#ffffff" />
      <circle cx="256" cy="323" r="6" fill="#FBBF24" />
      <g filter={url("tm-spark-glow")}>
        <path
          d="M256 82 C 266 120, 276 130, 314 140 C 276 150, 266 160, 256 198 C 246 160, 236 150, 198 140 C 236 130, 246 120, 256 82 Z"
          fill={url("tm-spark")}
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </g>
      <circle cx="256" cy="140" r="8" fill="#ffffff" fillOpacity="0.85" />
    </svg>
  );
}
