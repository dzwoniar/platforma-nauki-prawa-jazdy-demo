import { useId, type ReactNode } from "react";

/*
 * Simple top-down drawings of each lesson's situation (viewBox 320×220).
 * "You" are always the green car; everyone who goes first is marked with a yellow star.
 */

const GRASS = "#c3ebcd";
const ROAD = "#5f6b7a";
const MARK = "#ffffff";

function Car({ x, y, rotate = 0, color = "#15803d", label }: { x: number; y: number; rotate?: number; color?: string; label?: string }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect x={-12} y={-19} width={24} height={38} rx={7} fill={color} stroke="#1f2a37" strokeOpacity={0.25} strokeWidth={2} />
      <rect x={-8} y={-12} width={16} height={9} rx={3} fill="#dbeafe" />
      <rect x={-8} y={8} width={16} height={6} rx={2} fill="#dbeafe" opacity={0.8} />
      {label && <text x={0} y={2} fill="white" fontSize={9} fontWeight={800} textAnchor="middle" transform={`rotate(${-rotate})`}>{label}</text>}
    </g>
  );
}

function Person({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={2} rx={9} ry={6} fill="#7048e8" />
      <circle cx={0} cy={0} r={5.5} fill="#ffd8a8" stroke="#1f2a37" strokeOpacity={0.3} />
    </g>
  );
}

function Bike({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <rect x={-2.5} y={-16} width={5} height={32} rx={2.5} fill="#1f2a37" />
      <rect x={-9} y={-9} width={18} height={4} rx={2} fill="#1f2a37" />
      <ellipse cx={0} cy={0} rx={8} ry={6} fill="#f08c00" />
      <circle cx={0} cy={-2} r={5} fill="#ffd8a8" stroke="#1f2a37" strokeOpacity={0.3} />
    </g>
  );
}

function Star({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={11} fill="#fff3bf" stroke="#fab005" strokeWidth={2} />
      <path d="M0 -6.5 L1.9 -2 L6.7 -2 L2.8 1 L4.2 5.8 L0 3 L-4.2 5.8 L-2.8 1 L-6.7 -2 L-1.9 -2 Z" fill="#fab005" />
    </g>
  );
}

function Zebra({ x, y, width, height, vertical = false }: { x: number; y: number; width: number; height: number; vertical?: boolean }) {
  const stripes: ReactNode[] = [];
  if (vertical) for (let offset = 3; offset < height - 3; offset += 10) stripes.push(<rect key={offset} x={x} y={y + offset} width={width} height={6} fill={MARK} />);
  else for (let offset = 3; offset < width - 3; offset += 10) stripes.push(<rect key={offset} x={x + offset} y={y} width={6} height={height} fill={MARK} />);
  return <g>{stripes}</g>;
}

function Crossroads() {
  return (
    <g>
      <rect x={0} y={80} width={320} height={60} fill={ROAD} />
      <rect x={130} y={0} width={60} height={220} fill={ROAD} />
      <path d="M0 110 H118 M202 110 H320" stroke={MARK} strokeWidth={2.5} strokeDasharray="12 10" />
      <path d="M160 0 V68 M160 152 V220" stroke={MARK} strokeWidth={2.5} strokeDasharray="12 10" />
    </g>
  );
}

function Scene({ label, children }: { label: string; children: (arrow: Arrows) => ReactNode }) {
  const id = `arrow-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  return (
    <svg className="scene" role="img" aria-label={label} viewBox="0 0 320 220" xmlns="http://www.w3.org/2000/svg">
      <defs>
        {(["green", "orange"] as const).map((color) => (
          <marker id={`${id}-${color}`} key={color} viewBox="0 0 10 10" refX={6} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 Z" fill={color === "green" ? "#15803d" : "#f08c00"} />
          </marker>
        ))}
      </defs>
      <rect width={320} height={220} fill={GRASS} />
      {children({ green: `url(#${id}-green)`, orange: `url(#${id}-orange)` })}
    </svg>
  );
}

type Arrows = { green: string; orange: string };

const arrowStyle = { fill: "none", strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

const scenes: Record<string, { label: string; draw: (arrow: Arrows) => ReactNode }> = {
  "prawa-reka": {
    label: "Skrzyżowanie bez znaków. Twoje zielone auto jedzie z dołu, pomarańczowe auto nadjeżdża z prawej strony i jedzie pierwsze.",
    draw: (arrow) => (
      <>
        <Crossroads />
        <path d="M226 96 H120" stroke="#f08c00" markerEnd={arrow.orange} {...arrowStyle} />
        <Car x={246} y={96} rotate={-90} color="#f08c00" />
        <Car x={175} y={178} />
        <path d="M175 150 V128" stroke="#15803d" strokeDasharray="4 7" markerEnd={arrow.green} {...arrowStyle} />
        <Star x={268} y={70} />
      </>
    ),
  },
  "skret-w-lewo": {
    label: "Skręcasz w lewo. Auto z naprzeciwka jedzie prosto i jedzie pierwsze.",
    draw: (arrow) => (
      <>
        <Crossroads />
        <path d="M145 60 V196" stroke="#f08c00" markerEnd={arrow.orange} {...arrowStyle} />
        <Car x={145} y={40} rotate={180} color="#f08c00" />
        <Car x={175} y={182} />
        <path d="M175 158 C175 120 160 100 100 100" stroke="#15803d" strokeDasharray="4 7" markerEnd={arrow.green} {...arrowStyle} />
        <Star x={118} y={40} />
      </>
    ),
  },
  "piesi-przejscie": {
    label: "Pieszy idzie po pasach. Twoje auto zatrzymuje się przed przejściem.",
    draw: () => (
      <>
        <rect x={0} y={70} width={320} height={80} fill={ROAD} />
        <path d="M0 110 H120 M200 110 H320" stroke={MARK} strokeWidth={2.5} strokeDasharray="12 10" />
        <Zebra x={140} y={72} width={44} height={76} vertical={false} />
        <Person x={162} y={128} />
        <path d="M162 116 V92" stroke="#7048e8" strokeWidth={4} strokeLinecap="round" strokeDasharray="2 7" fill="none" />
        <Car x={100} y={130} rotate={90} />
        <rect x={124} y={118} width={4} height={24} rx={2} fill="#e03131" />
        <Star x={196} y={160} />
      </>
    ),
  },
  "piesi-nie-omijaj": {
    label: "Auto obok stoi przed pasami. Może za nim idzie pieszy, więc Ty też się zatrzymujesz.",
    draw: () => (
      <>
        <rect x={0} y={60} width={320} height={100} fill={ROAD} />
        <path d="M0 110 H320" stroke={MARK} strokeWidth={2.5} strokeDasharray="12 10" />
        <Zebra x={170} y={62} width={44} height={96} />
        <Car x={145} y={135} rotate={90} color="#1971c2" />
        <Person x={192} y={136} />
        <Car x={80} y={86} rotate={90} />
        <rect x={150} y={74} width={4} height={24} rx={2} fill="#e03131" />
        <text x={192} y={186} fill="#1f2a37" fontSize={13} fontWeight={800} textAnchor="middle">Nie widzisz go!</text>
      </>
    ),
  },
  "piesi-skret": {
    label: "Skręcasz w prawo. Pieszy przechodzi przez ulicę, w którą wjeżdżasz, i idzie pierwszy.",
    draw: (arrow) => (
      <>
        <Crossroads />
        <Zebra x={204} y={82} width={30} height={56} vertical />
        <Person x={219} y={100} />
        <Car x={175} y={182} />
        <path d="M175 158 C175 135 185 125 196 125" stroke="#15803d" strokeDasharray="4 7" markerEnd={arrow.green} {...arrowStyle} />
        <Star x={250} y={66} />
      </>
    ),
  },
  "rowerzysci-przejazd": {
    label: "Rowerzysta jedzie przejazdem dla rowerów. Twoje auto czeka przed przejazdem.",
    draw: () => (
      <>
        <rect x={0} y={70} width={320} height={80} fill={ROAD} />
        <path d="M0 110 H130 M200 110 H320" stroke={MARK} strokeWidth={2.5} strokeDasharray="12 10" />
        <rect x={148} y={70} width={30} height={80} fill="#e8590c" opacity={0.75} />
        <path d="M148 70 V150 M178 70 V150" stroke={MARK} strokeWidth={2.5} strokeDasharray="6 5" />
        <Bike x={163} y={124} />
        <Car x={100} y={130} rotate={90} />
        <rect x={132} y={118} width={4} height={24} rx={2} fill="#e03131" />
        <Star x={196} y={160} />
      </>
    ),
  },
  "rowerzysci-skret": {
    label: "Skręcasz w prawo. Rowerzysta po Twojej prawej jedzie prosto i jedzie pierwszy.",
    draw: (arrow) => (
      <>
        <Crossroads />
        <rect x={192} y={140} width={14} height={80} fill="#e8590c" opacity={0.75} />
        <rect x={192} y={0} width={14} height={80} fill="#e8590c" opacity={0.75} />
        <Bike x={199} y={170} />
        <path d="M199 150 V70" stroke="#f08c00" markerEnd={arrow.orange} {...arrowStyle} />
        <Car x={172} y={186} />
        <path d="M172 162 C172 135 182 126 220 126" stroke="#15803d" strokeDasharray="4 7" markerEnd={arrow.green} {...arrowStyle} />
        <Star x={232} y={168} />
      </>
    ),
  },
};

const fallback = {
  label: "Skrzyżowanie widziane z góry.",
  draw: () => (
    <>
      <Crossroads />
      <Car x={175} y={178} />
    </>
  ),
};

export function hasIllustration(key: string | undefined): boolean {
  return key !== undefined && key in scenes;
}

/** The drawing for a lesson; falls back to a plain crossroads. */
export function Illustration({ name }: { name?: string }) {
  const scene = (name && scenes[name]) || fallback;
  return <Scene label={scene.label}>{scene.draw}</Scene>;
}

/** Legend under every drawing so the colours always mean the same thing. */
export function IllustrationLegend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-slate-600">
      <li className="flex items-center gap-1.5"><span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm bg-[#15803d]" /> Ty</li>
      <li className="flex items-center gap-1.5"><span aria-hidden="true">⭐</span> jedzie / idzie pierwszy</li>
    </ul>
  );
}
