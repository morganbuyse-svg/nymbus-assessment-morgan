import { useRef, type KeyboardEvent } from "react";
import "../styles/switch.css";
interface SwitchOption<T extends string> {
  value: T;
  label: string;
}
interface SwitchProps<T extends string> {
  /** Spoken name of the group, such as "Color the graph by". */
  label: string;
  /** The choices, in order. Two on the dashboard. */
  options: readonly SwitchOption<T>[];
  /** The chosen value. The parent owns it. */
  value: T;
  onChange: (value: T) => void;
}
/** A white pill with two choices, 46px each. The chosen one is ink with white text. A radiogroup of radios. */
export function Switch<T extends string>({ label, options, value, onChange }: SwitchProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const at = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (at + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (at - 1 + options.length) % options.length;
    if (next < 0) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div className="switch" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o, i) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className={`switch__option${checked ? " switch__option--checked" : ""}`}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
