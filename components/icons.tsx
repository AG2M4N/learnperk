// Inline icon set (no external dependency). Color inherits via currentColor.
type P = { className?: string };
const s = (className = "h-5 w-5") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
});

export const BoltIcon = ({ className }: P) => (
  <svg {...s(className)} fill="currentColor" stroke="none">
    <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />
  </svg>
);
export const PlayIcon = ({ className }: P) => (
  <svg {...s(className)} fill="currentColor" stroke="none">
    <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
  </svg>
);
export const PauseIcon = ({ className }: P) => (
  <svg {...s(className)} fill="currentColor" stroke="none">
    <rect x="6" y="5" width="4" height="14" rx="1" />
    <rect x="14" y="5" width="4" height="14" rx="1" />
  </svg>
);
export const CoinIcon = ({ className }: P) => (
  <svg {...s(className)} fill="currentColor" stroke="none">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="7.5" fill="rgba(0,0,0,0.18)" />
    <path d="M12 7.2v9.6M9.6 9.6h3.2a1.6 1.6 0 0 1 0 3.2h-2.4a1.6 1.6 0 0 0 0 3.2h3.4"
      fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const CheckIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M5 13l4 4L19 7" /></svg>
);
export const WarningIcon = ({ className }: P) => (
  <svg {...s(className)}>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </svg>
);
export const ChevronLeft = ({ className }: P) => (
  <svg {...s(className)}><path d="M15 6l-6 6 6 6" /></svg>
);
export const FilterIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M4 6h16M7 12h10M10 18h4" /></svg>
);

// Bottom nav
export const HomeIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M4 11.5 12 4l8 7.5M6 10v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-9" /></svg>
);
export const SearchIcon = ({ className }: P) => (
  <svg {...s(className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" /></svg>
);
export const GiftIcon = ({ className }: P) => (
  <svg {...s(className)}>
    <rect x="4" y="9" width="16" height="11" rx="1.5" /><path d="M4 13h16M12 9v11" />
    <path d="M12 9S10.5 4 8 5.2 9.5 9 12 9Zm0 0s1.5-5 4-3.8S14.5 9 12 9Z" />
  </svg>
);
export const BookmarkIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M6 4h12v16l-6-4-6 4V4Z" /></svg>
);
export const UserIcon = ({ className }: P) => (
  <svg {...s(className)}><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></svg>
);
export const ExitIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M14 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2M9 12h11m0 0-3-3m3 3-3 3" /></svg>
);

// Video action bar
export const ShareIcon = ({ className }: P) => (
  <svg {...s(className)}><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" /></svg>
);
export const ThumbUpIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M7 10v10H4V10h3Zm0 0 4-7a2 2 0 0 1 2 2v3h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7" /></svg>
);
export const ThumbDownIcon = ({ className }: P) => (
  <svg {...s(className)}><path d="M17 14V4h3v10h-3Zm0 0-4 7a2 2 0 0 1-2-2v-3H6a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 6.2 4H17" /></svg>
);
export const YoutubeMark = ({ className }: P) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M21.6 7.2s-.2-1.4-.8-2c-.7-.8-1.6-.8-2-.9C16 4 12 4 12 4s-4 0-6.8.3c-.4.1-1.3.1-2 .9-.6.6-.8 2-.8 2S2 8.8 2 10.5v1.4c0 1.7.2 3.3.2 3.3s.2 1.4.8 2c.7.8 1.7.8 2.1.9 1.5.1 6.4.3 6.4.3s4 0 6.8-.3c.4-.1 1.3-.1 2-.9.6-.6.8-2 .8-2s.2-1.6.2-3.3v-1.4c0-1.7-.2-3.3-.2-3.3ZM10 14.6V8.8l5.2 2.9-5.2 2.9Z" />
  </svg>
);
