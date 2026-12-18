import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Tone = "light" | "dark";
type Art = "aurora" | "dusk" | "ember" | "verdant" | "none";

const ART: Record<Art, string> = {
  aurora:
    "radial-gradient(120% 90% at 20% 10%, #7dd3fc 0%, transparent 55%), radial-gradient(90% 80% at 85% 90%, #a78bfa 0%, transparent 60%), #0f172a",
  dusk: "radial-gradient(110% 90% at 80% 15%, #fb923c 0%, transparent 55%), radial-gradient(90% 80% at 10% 90%, #6366f1 0%, transparent 60%), #1e1b4b",
  ember:
    "radial-gradient(110% 90% at 25% 20%, #f87171 0%, transparent 55%), radial-gradient(90% 80% at 85% 85%, #f59e0b 0%, transparent 60%), #450a0a",
  verdant:
    "radial-gradient(110% 90% at 20% 15%, #86efac 0%, transparent 55%), radial-gradient(90% 80% at 90% 90%, #22d3ee 0%, transparent 60%), #052e2b",
  none: "linear-gradient(135deg, var(--muted-surface, #e5e7eb), var(--card, #fff))",
};

export interface GlassFolderProps {
  label: string;
  meta?: ReactNode;
  badge?: ReactNode;
  tone?: Tone;
  art?: Art;
  onClick?: () => void;
  appearDelay?: number;
  className?: string;
}

export default function GlassFolder({
  label,
  meta,
  badge,
  tone = "light",
  art = "aurora",
  onClick,
  appearDelay = 0,
  className,
}: GlassFolderProps) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const dark = tone === "dark";

  return (
    <button
      type="button"
      onClick={onClick}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTilt({
          x: ((e.clientX - r.left) / r.width - 0.5) * 2,
          y: ((e.clientY - r.top) / r.height - 0.5) * 2,
        });
      }}
      onPointerLeave={() => setTilt({ x: 0, y: 0 })}
      aria-label={`Abrir pasta ${label}`}
      className={cn(
        "group relative block w-full max-w-[280px] cursor-pointer text-left outline-none animate-rise",
        "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--ring,#6366f1)] rounded-[22px]",
        className,
      )}
      style={{ animationDelay: `${appearDelay}ms`, perspective: 900 }}
    >
      <div className="relative" style={{ aspectRatio: "4 / 3.1" }}>
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-[22%] w-[42%] rounded-t-[16px]"
          style={{
            background: dark ? "#1f2937" : "#cbd5e1",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.35)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 top-[12%] overflow-hidden rounded-[8px_22px_22px_22px]"
          style={{ background: ART[art], boxShadow: "0 18px 40px -18px rgba(15,23,42,.55)" }}
        />
        <div
          className="absolute inset-x-0 bottom-0 top-[22%] flex flex-col justify-end overflow-hidden rounded-[18px] p-4 transition-transform duration-300 ease-out"
          style={{
            transform: `rotateX(${(-tilt.y * 7).toFixed(2)}deg) rotateY(${(tilt.x * 9).toFixed(2)}deg)`,
            transformOrigin: "50% 100%",
            background: dark ? "rgba(15,23,42,.55)" : "rgba(255,255,255,.42)",
            backdropFilter: "blur(14px) saturate(1.4)",
            WebkitBackdropFilter: "blur(14px) saturate(1.4)",
            border: `1px solid ${dark ? "rgba(255,255,255,.14)" : "rgba(255,255,255,.65)"}`,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,.5)",
            color: dark ? "#f8fafc" : "#0f172a",
          }}
        >
          {badge && (
            <span
              className="absolute right-3 top-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{
                background: dark ? "rgba(255,255,255,.16)" : "rgba(15,23,42,.1)",
              }}
            >
              {badge}
            </span>
          )}
          <span className="text-[17px] font-semibold capitalize leading-tight">{label}</span>
          {meta && <span className="mt-1 text-[12px] leading-snug opacity-75">{meta}</span>}
        </div>
      </div>
    </button>
  );
}
