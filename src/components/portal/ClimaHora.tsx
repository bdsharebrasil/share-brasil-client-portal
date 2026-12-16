import { CloudSunRain } from "lucide-react";
import { agora, TIME_ZONE, usePortalClock } from "@/lib/clock";
import { useClima } from "@/lib/queries";
import { cn } from "@/lib/utils";

const formatadorHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

export function ClimaHora({ className }: { className?: string }) {
  usePortalClock();
  const { data: temperatura } = useClima();

  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-2xl border border-border/60 bg-linear-to-br from-muted/80 to-muted px-3 py-1.5 font-sans shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_4px_8px_-2px_rgb(0_0_0/0.05)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08)]",
        className,
      )}
    >
      <CloudSunRain className="size-5 shrink-0 text-foreground/75" strokeWidth={1.75} aria-hidden />
      <div className="flex flex-col gap-1 leading-none">
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {temperatura === undefined ? "--" : Math.round(temperatura)}°
        </p>
        <time className="text-[11px] tabular-nums text-muted-foreground">
          {formatadorHora.format(agora())}
        </time>
      </div>
    </div>
  );
}
