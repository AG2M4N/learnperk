"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookmarkIcon, GiftIcon, HomeIcon, SearchIcon, UserIcon } from "./icons";

const tabs = [
  { href: "/feed", Icon: HomeIcon, match: "/feed" },
  { href: "/search", Icon: SearchIcon, match: "/search" },
  { href: "/offers", Icon: GiftIcon, match: "/offers", center: true },
  { href: "/wallet", Icon: BookmarkIcon, match: "/wallet" },
  { href: "/profile", Icon: UserIcon, match: "/profile" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="z-30 flex shrink-0 items-center justify-around border-t border-white/10 bg-black/80 px-2 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-2 backdrop-blur-xl">
      {tabs.map(({ href, Icon, match, center }, i) => {
        const active = pathname === match;
        return (
          <Link
            key={i}
            href={href}
            aria-label={match}
            className={`grid place-items-center rounded-full p-2.5 transition ${
              center
                ? active
                  ? "bg-lp text-black"
                  : "bg-white/10 text-white"
                : active
                  ? "text-white"
                  : "text-white/40"
            }`}
          >
            <Icon className="h-6 w-6" />
          </Link>
        );
      })}
    </nav>
  );
}
