import { useId } from "react";

const TRUENO =
  "M21.2 1.8 L7.2 14.8 H16.2 L11 30 L25.8 13 H16.6 Z";

export function LogoPizza({ className = "size-8" }: { className?: string }) {
  const clipId = `pizza-loka-${useId().replace(/:/g, "")}`;

  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={className}
      overflow="visible"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={TRUENO} />
        </clipPath>
      </defs>
      <path
        d={TRUENO}
        fill="#f6e27a"
        stroke="#e0a020"
        strokeWidth="1.35"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M21.2 1.8 L7.2 14.8"
        fill="none"
        stroke="#c47a2c"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <g clipPath={`url(#${clipId})`}>
        <circle cx="16.2" cy="9.4" r="2.55" fill="#d6453d" />
        <circle cx="16.2" cy="9.4" r="1.95" fill="#9a2d2d" />
        <circle cx="14.2" cy="16.2" r="2.25" fill="#d6453d" />
        <circle cx="14.2" cy="16.2" r="1.7" fill="#9a2d2d" />
        <circle cx="16.8" cy="22.4" r="2.45" fill="#d6453d" />
        <circle cx="16.8" cy="22.4" r="1.85" fill="#9a2d2d" />
        <circle cx="18.6" cy="13.2" r="1.35" fill="#3d6b45" />
        <circle cx="13.4" cy="21.2" r="1.25" fill="#3d6b45" />
      </g>
    </svg>
  );
}
