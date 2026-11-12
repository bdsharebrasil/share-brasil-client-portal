import type { LucideIcon } from "lucide-react";
import { PageHeader } from "./ui";

export function EmBreve({
  title,
  eyebrow,
  icon: Icon,
  text,
}: {
  title: string;
  eyebrow: string;
  icon: LucideIcon;
  text: string;
}) {
  return (
    <div className="animate-rise">
      <PageHeader eyebrow={eyebrow} title={title} />
      <div className="px-4 sm:px-8">
        <div className="panel flex flex-col items-center gap-3 px-6 py-16 text-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-primary/12 text-primary">
            <Icon className="size-6" />
          </div>
          <p className="font-display text-lg font-semibold">Em preparação</p>
          <p className="max-w-md text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
    </div>
  );
}
