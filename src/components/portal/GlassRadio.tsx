import { useId, type CSSProperties } from "react";

type GlassRadioProps<T extends string> = {
  value: T;
  onChange: (value: T) => void;
  items: { value: T; label: string }[];
  ariaLabel?: string;
};

/** Seletor segmentado com vidro fosco e glider com overshoot controlado. */
export function GlassRadio<T extends string>({
  value,
  onChange,
  items,
  ariaLabel,
}: GlassRadioProps<T>) {
  const id = useId();
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.value === value),
  );

  return (
    <div
      className="glass-radio"
      role="radiogroup"
      aria-label={ariaLabel}
      style={{ "--glass-count": items.length, "--glass-index": activeIndex } as CSSProperties}
    >
      <span className="glass-radio-glider" aria-hidden="true" />
      {items.map((item) => (
        <button
          key={`${id}-${item.value}`}
          type="button"
          role="radio"
          aria-checked={value === item.value}
          className={value === item.value ? "is-active" : ""}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
