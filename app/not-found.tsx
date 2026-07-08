import Link from "next/link";
import { Brand } from "@/components/Brand";

// Branded fallback for any unknown / invalidated route. Rendered inside the
// phone-column shell, so it reads as part of the app rather than a raw 404.
export default function NotFound() {
  return (
    <div className="grid h-dvh place-items-center px-8 text-center sm:h-full">
      <div className="animate-pop">
        <div className="mx-auto mb-5 w-fit">
          <Brand size="lg" />
        </div>
        <p className="text-5xl font-extrabold text-lp">404</p>
        <h1 className="mt-2 text-lg font-semibold">This page isn&apos;t available</h1>
        <p className="mt-1.5 text-sm text-white/50">
          The link may be broken or the page may have moved.
        </p>
        <Link
          href="/gvb"
          className="mt-6 inline-block rounded-2xl bg-lp px-6 py-3 text-sm font-semibold text-black"
        >
          Back to GVB
        </Link>
      </div>
    </div>
  );
}
