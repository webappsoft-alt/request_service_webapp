"use client";

export function DesignAssistantMark({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="m3.75 11.25 7.75-6.5 7.75 6.5v8.5H3.75v-8.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M8 19.75v-6h7.1v6M10 16.25h3.1"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
      <path
        d="M19.5 2.8v4.4m-2.2-2.2h4.4m-3.75-1.55 3.1 3.1m0-3.1-3.1 3.1"
        stroke="#8BE4FF"
        strokeLinecap="round"
        strokeWidth="1.35"
      />
      <circle cx="11.5" cy="11.1" fill="#8BE4FF" r="1" />
    </svg>
  );
}
