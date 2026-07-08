import { BoltIcon } from "./icons";

// LearnPerk wordmark + mark (dark theme, amber accent).
export function Brand({ size = "md" }: { size?: "md" | "lg" }) {
  const big = size === "lg";
  return (
    <div className="flex items-center gap-2">
      <span
        className={`grid place-items-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-black shadow-lg shadow-orange-500/20 ${
          big ? "h-11 w-11" : "h-7 w-7"
        }`}
      >
        <BoltIcon className={big ? "h-5 w-5" : "h-4 w-4"} />
      </span>
      <span
        className={`font-semibold tracking-tight text-white ${big ? "text-2xl" : "text-lg"}`}
      >
        Learn<span className="text-lp">Perk</span>
      </span>
    </div>
  );
}
