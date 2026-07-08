"use client";

// Post-login landing resolver. Reads the bootstrapped session and routes by
// whether the rider has built up video preferences yet:
//   • no category preferences (new, or opened once but never watched) → /search
//   • has preferences (has actually watched before)                   → /feed
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/providers";
import { Brand } from "@/components/Brand";

export default function StartPage() {
  const router = useRouter();
  const { session } = useSession();
  const routed = useRef(false);

  useEffect(() => {
    if (!session || routed.current) return;
    routed.current = true;

    // Personalised feed only makes sense once they have preferences; otherwise
    // send them to search to discover videos and build them.
    const hasPreferences = (session.categoryPrefs?.length ?? 0) > 0;
    router.replace(hasPreferences ? "/feed" : "/search");
  }, [session, router]);

  return (
    <div className="grid min-h-0 flex-1 place-items-center">
      <div className="animate-pop">
        <Brand size="lg" />
      </div>
    </div>
  );
}
