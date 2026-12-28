import type { ReactNode } from "react";
import { shapePath } from "../../ui/shapes";
import type { ProblemKind } from "../../setup/importMachine";
/**
 * The drawings for the problem screens 3.2 to 3.5 (3.6 reuses 3.3). Each is one picture
 * on the screen's `light-purple`, hidden from screen readers, and every color is a token.
 */
const SHAPE = shapePath("other");
type Tone = "blue" | "lime" | "orange" | "amber" | "white" | "sky";
const TONES: Record<Tone, [string, string]> = {
  blue: ["--plaid-blue-light", "--plaid-blue-dark"],
  lime: ["--plaid-lime-light", "--plaid-lime-dark"],
  orange: ["--plaid-orange-light", "--plaid-orange-dark"],
  amber: ["--plaid-amber-light", "--plaid-amber-dark"],
  white: ["--canvas", "--plaid-white-shade"],
  sky: ["--plaid-bank-sky", "--plaid-sky-dark"],
};
const stop = (v: string) => ({ stopColor: `var(${v})` });
/** The gradients a drawing uses, with ids made from `p`. The gloss is the white diagonal streak. */
function Defs({ p, tones }: { p: string; tones: Tone[] }) {
  return (
    <defs>
      {tones.map((t) => (
        <linearGradient key={t} id={`${p}-${t}`} x1="0" y1="0" x2=".5" y2="1">
          <stop offset="0" style={stop(TONES[t][0])} />
          <stop offset="1" style={stop(TONES[t][1])} />
        </linearGradient>
      ))}
      <linearGradient id={`${p}-gloss`} x1="0" y1=".18" x2="1" y2=".82">
        <stop offset=".22" style={stop("--canvas")} stopOpacity="0" />
        <stop offset=".42" style={stop("--canvas")} stopOpacity=".5" />
        <stop offset=".56" style={stop("--canvas")} stopOpacity=".1" />
        <stop offset=".57" style={stop("--canvas")} stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}
const SHADOW = { filter: "var(--shadow-shape)" } as const;
/** A chunky bar spark around a shape. */
function Spark({ x, y, w, h, r }: { x: number; y: number; w: number; h: number; r: number }) {
  return <rect x={x - 5.5} y={y - h / 2} width="11" height={h} rx="5.5" transform={`rotate(${r} ${x} ${y})`} fill="var(--ink)" />;
}
function Svg({ children }: { children: ReactNode }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 390 380" preserveAspectRatio="xMidYMid meet" className="problem__art">
      {children}
    </svg>
  );
}
/** 3.2: two plugs pulled apart. */
export function PulledPlugPicture() {
  return (
    <Svg>
      <Defs p="pl" tones={["blue", "lime"]} />
      <path d="M-20 322 C70 332 26 204 100 204" fill="none" stroke="var(--ink)" strokeWidth="15" strokeLinecap="round" />
      <path d="M334 188 C404 188 340 74 420 60" fill="none" stroke="var(--ink)" strokeWidth="15" strokeLinecap="round" />
      <g style={SHADOW}>
        <rect x="176" y="172" width="38" height="15" rx="6" fill="var(--ink)" />
        <rect x="176" y="213" width="38" height="15" rx="6" fill="var(--ink)" />
        <rect x="84" y="150" width="100" height="100" rx="30" fill="url(#pl-blue)" />
        <rect x="84" y="150" width="100" height="100" rx="30" fill="url(#pl-gloss)" />
      </g>
      <g style={SHADOW}>
        <rect x="240" y="138" width="100" height="100" rx="30" fill="url(#pl-lime)" />
        <rect x="240" y="138" width="100" height="100" rx="30" fill="url(#pl-gloss)" />
        <rect x="240" y="160" width="24" height="15" rx="6" fill="var(--ink)" />
        <rect x="240" y="201" width="24" height="15" rx="6" fill="var(--ink)" />
      </g>
      <Spark x={224} y={112} w={11} h={32} r={6} />
      <Spark x={190} y={122} w={11} h={28} r={-38} />
      <Spark x={256} y={112} w={11} h={26} r={42} />
      <Spark x={212} y={268} w={11} h={26} r={-8} />
      <Spark x={180} y={262} w={11} h={22} r={34} />
    </Svg>
  );
}
/** 3.3 and 3.6: a card torn in two. */
export function TornCardPicture() {
  const left = "M126 78H203L182 132 208 178 180 230 203 298H126a24 24 0 0 1-24-24V102a24 24 0 0 1 24-24z";
  const right = "M205 78H268a24 24 0 0 1 24 24V274a24 24 0 0 1-24 24H205L182 230 210 178 184 132z";
  return (
    <Svg>
      <Defs p="tn" tones={["orange"]} />
      <g style={SHADOW} transform="translate(-16 8) rotate(-9 150 200)">
        <path d={left} fill="url(#tn-orange)" />
        <path d={left} fill="url(#tn-gloss)" />
        <circle cx="134" cy="112" r="14" fill="var(--ink)" />
        <rect x="120" y="222" width="52" height="17" rx="8.5" fill="var(--ink)" />
        <rect x="120" y="252" width="40" height="11" rx="5.5" fill="var(--ink)" fillOpacity=".5" />
      </g>
      <g style={SHADOW} transform="translate(20 2) rotate(10 250 190)">
        <path d={right} fill="url(#tn-orange)" />
        <path d={right} fill="url(#tn-gloss)" />
        <rect x="206" y="222" width="40" height="17" rx="8.5" fill="var(--ink)" />
      </g>
      <Spark x={205} y={64} w={11} h={30} r={18} />
      <Spark x={238} y={52} w={11} h={26} r={48} />
      <Spark x={172} y={60} w={11} h={24} r={-32} />
      <Spark x={186} y={330} w={11} h={28} r={-24} />
      <Spark x={216} y={322} w={11} h={22} r={30} />
    </Svg>
  );
}
const SPIRAL = "M183.7 178.1L183.9 178.8L184.0 179.6L184.0 180.4L183.8 181.2L183.5 181.9L183.0 182.5L182.6 183.2L182.2 184.1L181.8 185.1L181.3 186.2L180.6 187.1L179.6 187.7L178.6 187.9L177.6 187.8L176.5 187.7L175.5 187.8L174.3 188.3L172.9 189.0L171.4 189.6L169.9 189.8L168.6 189.3L167.6 188.3L166.9 187.0L166.3 185.8L165.4 185.0L163.9 184.4L162.0 183.8L160.0 183.1L158.5 181.8L157.9 180.3L158.2 178.5L159.0 176.8L159.6 175.3L159.7 173.7L158.9 172.0L157.7 169.9L156.6 167.6L156.4 165.3L157.3 163.5L159.2 162.4L161.4 161.7L163.4 161.1L164.7 159.9L165.4 157.8L166.1 155.1L167.2 152.2L168.9 150.2L171.2 149.6L173.6 150.4L176.0 151.8L178.0 153.0L180.0 153.2L182.3 152.1L185.1 150.3L188.3 148.8L191.3 148.6L193.6 150.1L194.9 152.8L195.5 155.9L196.1 158.6L197.5 160.3L200.2 161.3L203.9 162.1L207.6 163.4L210.1 165.6L210.7 168.6L209.5 171.8L207.3 174.8L205.6 177.3L205.3 179.8L206.8 182.7L209.1 186.2L210.9 190.2L211.1 193.9L209.2 196.7L205.6 198.1L201.6 198.7L198.2 199.3L196.1 201.1L195.0 204.4L194.0 208.9L192.3 213.3L189.5 216.1L185.8 216.7L182.0 215.1L178.4 212.6L175.3 210.7L172.3 210.5L168.8 212.0L164.7 214.4L160.1 216.2L155.9 216.1L152.7 213.8L150.8 209.8L149.9 205.3L148.8 201.6L146.6 199.0L142.9 197.5L138.1 196.0L133.5 193.7L130.5 190.4L129.9 186.1L131.4 181.7L133.8 177.6L135.7 173.9L135.9 170.3L134.5 166.3L132.2 161.6L130.7 156.5L131.1 151.7L133.8 148.0L138.1 145.7L143.0 144.4L147.1 142.9L150.0 140.3L152.1 136.2L154.1 131.1L156.9 126.3L160.8 123.2L165.6 122.4L170.6 123.9L175.2 126.3L179.5 128.1L183.7 128.4L188.3 127.0L193.6 124.9L199.2 123.6L204.5 124.3L208.6 127.3L211.4 132.0L213.2 137.2L215.1 141.7L218.0 145.1L222.5 147.6L227.8 150.1L232.9 153.5L236.2 158.0L237.0 163.3L235.6 168.9L233.3 174.1L231.4 178.9L231.1 183.7L232.5 188.9L234.4 194.7L235.5 200.9L234.5 206.7L231.1 211.3L226.0 214.5L220.5 216.7L215.6 219.0L211.8 222.4L208.8 227.2L205.8 232.8L201.9 238.1L196.8 241.5L190.9 242.4L184.8 241.1L179.0 238.8L173.6 237.0L168.3 236.7L162.5 237.9L156.1 239.7L149.3 240.5L143.1 239.2L138.0 235.5L134.4 230.1L131.7 224.2L129.0 218.9L125.2 214.7";
/** 3.4: a snail with a blue shell, taking its time. */
export function SnailPicture() {
  return (
    <Svg>
      <Defs p="sn" tones={["blue", "orange"]} />
      <rect x="38" y="298" width="314" height="16" rx="8" fill="var(--ink)" />
      <g style={SHADOW}>
        <path d="M301 156 292 112M316 156 332 114" fill="none" stroke="var(--plaid-orange-dark)" strokeWidth="10" strokeLinecap="round" />
        <circle cx="291" cy="108" r="12" fill="var(--ink)" />
        <circle cx="334" cy="110" r="12" fill="var(--ink)" />
        <path d="M66 298c0-26 30-38 68-38h118c20 0 30-10 30-32v-54a31 31 0 0 1 62 0v76c0 34-20 48-54 48z" fill="url(#sn-orange)" />
        <path d="M304 190q9 9 19 1" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
      </g>
      <g style={SHADOW}>
        <path d={SHAPE} transform="translate(66 66) scale(2.22)" fill="url(#sn-blue)" />
        <path d={SHAPE} transform="translate(66 66) scale(2.22)" fill="url(#sn-gloss)" />
        <path d={SPIRAL} fill="none" stroke="var(--ink)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </Svg>
  );
}
/** 3.5: a calendar with every day still empty and one new day marked. */
export function CalendarPicture() {
  const days: [number, number][] = [];
  for (const y of [163.5, 203.5, 243.5, 281.5]) for (const x of [100.5, 139.5, 178.5, 217.5, 256.5]) days.push([x, y]);
  days.length = 17;
  return (
    <Svg>
      <Defs p="cl" tones={["blue", "lime", "white"]} />
      <g style={SHADOW} transform="rotate(-5 195 195)">
        <rect x="80" y="88" width="230" height="240" rx="32" fill="url(#cl-white)" />
        <path d="M80 120a32 32 0 0 1 32-32h166a32 32 0 0 1 32 32v28H80z" fill="url(#cl-blue)" />
        <path d="M80 120a32 32 0 0 1 32-32h166a32 32 0 0 1 32 32v28H80z" fill="url(#cl-gloss)" />
        <rect x="126" y="64" width="17" height="46" rx="8.5" fill="var(--ink)" />
        <rect x="247" y="64" width="17" height="46" rx="8.5" fill="var(--ink)" />
        {days.map(([x, y]) => (
          <path key={`${x}-${y}`} d={SHAPE} transform={`translate(${x} ${y}) scale(.33)`} fill="var(--plaid-empty-shape)" />
        ))}
        <path d={SHAPE} transform="translate(174 276) scale(.46)" fill="url(#cl-lime)" stroke="var(--ink)" strokeWidth="6" />
      </g>
    </Svg>
  );
}
/** The picture for a problem kind. Screen 3.6 (`server-down`) reuses the 3.3 picture. */
export function ProblemPicture({ kind }: { kind: ProblemKind }) {
  switch (kind) {
    case "closed":
      return <PulledPlugPicture />;
    case "slow":
      return <SnailPicture />;
    case "no-recent":
      return <CalendarPicture />;
    default:
      return <TornCardPicture />;
  }
}
