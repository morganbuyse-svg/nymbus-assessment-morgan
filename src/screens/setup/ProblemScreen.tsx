import { useEffect, useRef, useState } from "react";
import { BackIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { problemContent, type ProblemButtonId } from "../../setup/problems";
import type { ProblemKind } from "../../setup/importMachine";
import "../../styles/components.css";
import "../../styles/problem-screen.css";
import type { SetupScreenProps } from "./types";

const STYLE_CLASS = {
  primary: "button-primary",
  secondary: "button-secondary",
  tertiary: "button-tertiary",
} as const;

/** The artwork per picture. Screen 26 reuses the screen 21 picture. */
function Picture({ kind }: { kind: ProblemKind }) {
  const svg = { "aria-hidden": true, viewBox: "0 0 390 380", preserveAspectRatio: "xMidYMid meet", className: "problem__art" } as const;
  if (kind === "closed") {
    return (
      <svg {...svg}>
        <path d="M-20 300 C70 310 30 190 112 190" fill="none" stroke="var(--ink)" strokeWidth="16" />
        <path d="M330 190 C400 190 340 84 420 70" fill="none" stroke="var(--ink)" strokeWidth="16" />
        <rect x="186" y="164" width="34" height="14" rx="5" fill="var(--ink)" />
        <rect x="186" y="202" width="34" height="14" rx="5" fill="var(--ink)" />
        <rect x="100" y="142" width="94" height="96" rx="26" fill="var(--surface)" />
        <rect x="254" y="138" width="92" height="104" rx="28" fill="var(--worth-it)" />
        <rect x="254" y="164" width="22" height="14" rx="4" fill="var(--ink)" />
        <rect x="254" y="202" width="22" height="14" rx="4" fill="var(--ink)" />
        <g stroke="var(--ink)" strokeWidth="9" strokeLinecap="round">
          <path d="M237 122V94" />
          <path d="M212 128 194 106" />
          <path d="M262 124 280 102" />
        </g>
      </svg>
    );
  }
  if (kind === "slow") {
    return (
      <svg {...svg}>
        <rect x="24" y="302" width="342" height="12" rx="6" fill="var(--ink)" fillOpacity=".22" />
        <path d="M303 150 292 106M318 150 334 108" stroke="var(--category-shopping)" strokeWidth="10" strokeLinecap="round" />
        <circle cx="291" cy="102" r="12" fill="var(--ink)" />
        <circle cx="336" cy="104" r="12" fill="var(--ink)" />
        <path d="M62 304c0-26 30-40 70-40h118c20 0 32-10 32-32v-58a31 31 0 0 1 62 0v78c0 34-20 52-54 52z" fill="var(--category-shopping)" />
        <circle cx="180" cy="186" r="98" fill="var(--category-dining)" />
        <path d="M180 186a18 18 0 0 1 36 0 36 36 0 0 1-72 0 54 54 0 0 1 108 0 72 72 0 0 1-144 0" fill="none" stroke="var(--ink)" strokeWidth="13" strokeLinecap="round" />
        <path d="M312 190q9 9 19 1" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === "no-recent") {
    const dots: [number, number][] = [];
    for (const y of [174, 216, 258, 300]) for (const x of [112, 153.5, 195, 236.5, 278]) dots.push([x, y]);
    dots.pop();
    dots.pop();
    return (
      <svg {...svg}>
        <g transform="rotate(-5 195 195)">
          <rect x="72" y="74" width="246" height="244" rx="32" fill="var(--surface)" />
          <path d="M72 106a32 32 0 0 1 32-32h182a32 32 0 0 1 32 32v32H72z" fill="var(--ink)" />
          <rect x="122" y="50" width="18" height="48" rx="9" fill="var(--category-coffee)" />
          <rect x="250" y="50" width="18" height="48" rx="9" fill="var(--category-coffee)" />
          {dots.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="13" fill="var(--fill)" />
          ))}
          <circle cx="195" cy="300" r="13" fill="var(--category-going-out)" />
        </g>
      </svg>
    );
  }
  // "error" and "server-down"
  return (
    <svg {...svg}>
      <g transform="translate(-14 6) rotate(-9 150 200)">
        <path d="M126 64H208L186 124 214 176 184 234 208 312H126a24 24 0 0 1-24-24V88a24 24 0 0 1 24-24z" fill="var(--surface)" />
        <circle cx="136" cy="102" r="17" fill="var(--ink)" />
        <rect x="120" y="220" width="62" height="20" rx="10" fill="var(--ink)" />
        <rect x="120" y="254" width="46" height="12" rx="6" fill="var(--ink)" fillOpacity=".5" />
      </g>
      <g transform="translate(26 0) rotate(10 260 200)">
        <path d="M208 64H270a24 24 0 0 1 24 24V288a24 24 0 0 1-24 24H208L184 234 214 176 186 124z" fill="var(--picture-torn-card)" />
        <rect x="206" y="220" width="34" height="20" rx="10" fill="var(--ink)" />
      </g>
      <g fill="var(--ink)">
        <polygon points="196,34 214,8 220,40" />
        <polygon points="236,48 262,32 254,60" />
        <polygon points="168,346 188,330 192,358" />
      </g>
    </svg>
  );
}

/** One screen for every setup problem (20, 21, 22, 25, 26). Words come from the fixed table, never from an error. */
export function ProblemScreen({
  kind,
  navigate,
  dispatchImport,
}: Pick<SetupScreenProps, "navigate" | "dispatchImport"> & { kind: ProblemKind }) {
  const content = problemContent(kind);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    headingRef.current?.focus();
    setAnnounce(content.heading);
  }, [content.heading]);

  function press(id: ProblemButtonId) {
    if (id === "try-again") dispatchImport({ t: "retry" });
    else if (id === "connect-different") dispatchImport({ t: "choose-bank" });
    else dispatchImport({ t: "choose-sample" });
  }

  return (
    <section data-testid={`setup-screen-${content.screen}`} className="setup-screen problem">
      <div className="problem__picture" data-part="picture-standard" data-problem={kind}>
        <span aria-hidden="true" className="problem__streak" />
        <Picture kind={kind} />
        <MenuRow
          overPicture
          left={
            kind === "slow" ? undefined : (
              <button type="button" className="icon-button" aria-label="Back to connect" onClick={() => navigate("07")}>
                <BackIcon />
              </button>
            )
          }
        />
      </div>
      <div className="problem__body">
        <h1 ref={headingRef} tabIndex={-1}>
          {content.heading}
        </h1>
        <p>{content.body}</p>
        <div className="problem__actions">
          {content.buttons.map((b) => (
            <button key={b.id} type="button" className={STYLE_CLASS[b.style]} onClick={() => press(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
      <div role="status" aria-live="polite" className="problem__announce">
        {announce}
      </div>
    </section>
  );
}
