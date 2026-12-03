import type { ReactNode } from 'react';

import { PROJECT, SHEETS, type SheetId } from './story';

/* The plan set, drawn by hand on a 1200 by 800 sheet: light lines on dark paper. Sizes follow the made-up building
   (a 50 by 120 foot lot, a five storey block), so what the agent measures is what the drawing shows. */

export const SHEET_W = 1200;
export const SHEET_H = 800;

/** A dimension: a line between two points with slashed ends, and its size beside it. */
function Dim({
  x1,
  y1,
  x2,
  y2,
  label,
  dx = 0,
  dy = 0,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  dx?: number;
  dy?: number;
}) {
  const across = x1 === x2;
  const tick = (x: number, y: number) => <path d={`M${x - 4} ${y + 4}L${x + 4} ${y - 4}`} />;
  return (
    <g className="pc-dim">
      <path d={`M${x1} ${y1}L${x2} ${y2}`} />
      {tick(x1, y1)}
      {tick(x2, y2)}
      <text
        x={(x1 + x2) / 2 + (across ? 8 : 0) + dx}
        y={(y1 + y2) / 2 + (across ? 3 : -6) + dy}
        textAnchor={across ? 'start' : 'middle'}
      >
        {label}
      </text>
    </g>
  );
}

/** A tree seen from above: a scalloped crown and its trunk. */
function Tree({ x, y, r = 13, gone = false }: { x: number; y: number; r?: number; gone?: boolean }) {
  const bumps = 9;
  const bump = r * Math.sin(Math.PI / bumps) * 1.25;
  let d = '';
  for (let index = 0; index <= bumps; index += 1) {
    const angle = (index / bumps) * Math.PI * 2 - Math.PI / 2;
    const px = (x + Math.cos(angle) * r).toFixed(2);
    const py = (y + Math.sin(angle) * r).toFixed(2);
    d += index === 0 ? `M${px} ${py}` : `A${bump.toFixed(2)} ${bump.toFixed(2)} 0 0 1 ${px} ${py}`;
  }
  return (
    <g className="pc-tree" data-gone={gone || undefined}>
      <path d={`${d}Z`} />
      <circle cx={x} cy={y} r={1.8} />
      {gone && (
        <path className="pc-cross" d={`M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}`} />
      )}
    </g>
  );
}

/** A flight of stairs in plan: its treads, and the arrow that says which way is up. */
function Stair({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const treads = Array.from({ length: 9 }, (_, index) => x + 8 + index * ((w - 16) / 8));
  return (
    <g>
      <rect className="pc-wall-in" x={x} y={y} width={w} height={h} />
      <g className="pc-thin">
        {treads.map((tx) => (
          <path key={tx} d={`M${tx} ${y + 6}V${y + h - 6}`} />
        ))}
        <path d={`M${x + 10} ${y + h / 2}H${x + w - 14}`} />
        <path d={`M${x + w - 20} ${y + h / 2 - 5}L${x + w - 13} ${y + h / 2}L${x + w - 20} ${y + h / 2 + 5}`} />
      </g>
    </g>
  );
}

/** A door: the gap in the wall is left open in the plan, the leaf and its swing are drawn in it. */
function Door({ x, y, size, turn = 0 }: { x: number; y: number; size: number; turn?: number }) {
  return (
    <g className="pc-thin" transform={`rotate(${turn} ${x} ${y})`}>
      <path d={`M${x} ${y}V${y - size}`} />
      <path d={`M${x} ${y - size}A${size} ${size} 0 0 1 ${x + size} ${y}`} strokeDasharray="2 3" />
    </g>
  );
}

function NorthArrow({ x, y }: { x: number; y: number }) {
  return (
    <g className="pc-thin">
      <circle cx={x} cy={y} r={17} />
      <path className="pc-solid" d={`M${x} ${y - 13}L${x + 6} ${y + 8}L${x} ${y + 4}L${x - 6} ${y + 8}Z`} />
      <text className="pc-label" x={x} y={y - 23} textAnchor="middle">
        N
      </text>
    </g>
  );
}

function ScaleBar({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[0, 1, 2, 3].map((index) => (
        <rect
          key={index}
          className={index % 2 ? 'pc-bar-light' : 'pc-bar-dark'}
          x={x + index * 35}
          y={y}
          width={35}
          height={5}
        />
      ))}
      {['0', '8', '16', '24', '32′'].map((label, index) => (
        <text key={label} className="pc-label" x={x + index * 35} y={y + 18} textAnchor="middle">
          {label}
        </text>
      ))}
    </g>
  );
}

/** The site plan: the lot, the building on it, the two neighbours, the sidewalk with its trees, and the street. */
function SitePlan() {
  return (
    <g>
      {/* Neighbouring lots and their buildings, quieter than the project. */}
      <g className="pc-near">
        <path d="M190 140H850M190 140V668M850 140V668" />
        <path className="pc-fill-near" d="M206 176H396V318H382V560H396V640H206V520H224V380H206Z" />
        <path className="pc-fill-near" d="M644 160H830V452H812V612H644Z" />
      </g>
      <text className="pc-label" x={301} y={404} textAnchor="middle">
        ADJACENT BUILDING
      </text>
      <text className="pc-label" x={301} y={418} textAnchor="middle">
        0613/026
      </text>
      <text className="pc-label" x={737} y={384} textAnchor="middle">
        ADJACENT BUILDING
      </text>
      <text className="pc-label" x={737} y={398} textAnchor="middle">
        0613/028
      </text>

      {/* The rear yard. */}
      <text className="pc-label" x={470} y={170} textAnchor="middle">
        REAR YARD
      </text>

      {/* The building: a five storey block with its entry set back from the street. */}
      <path className="pc-own" d="M432 193H608V624H548V612H492V624H432Z" />
      <rect className="pc-dash" x={450} y={212} width={140} height={86} rx={2} />
      <text className="pc-label" x={520} y={260} textAnchor="middle">
        ROOF DECK ABOVE
      </text>
      <text className="pc-name" x={520} y={420} textAnchor="middle">
        418 ALDER
      </text>
      <text className="pc-label" x={520} y={438} textAnchor="middle">
        5 STORIES · 12 HOMES
      </text>
      <path className="pc-solid" d="M520 650L514 660H526Z" />
      <text className="pc-label" x={536} y={659}>
        ENTRY
      </text>

      {/* The lot, on its property lines. */}
      <rect className="pc-pl" x={410} y={140} width={220} height={528} />
      <text className="pc-label" x={520} y={132} textAnchor="middle">
        P.L. 50′-0″
      </text>
      <text className="pc-label" x={644} y={404} transform="rotate(90 644 404)" textAnchor="middle">
        P.L. 120′-0″
      </text>

      {/* What zoning asks the building to keep clear. */}
      <Dim x1={575} y1={140} x2={575} y2={193} label="12′-0″" />
      <Dim x1={455} y1={624} x2={455} y2={668} label="10′-0″" />
      <Dim x1={410} y1={480} x2={432} y2={480} label="5′" />
      <Dim x1={608} y1={480} x2={630} y2={480} label="5′" />

      {/* The sidewalk, its trees, and the street. */}
      <path className="pc-near" d="M150 668H890M150 706H890" />
      <text className="pc-label" x={180} y={691}>
        SIDEWALK
      </text>
      <Tree x={452} y={687} />
      <Tree x={520} y={687} />
      <Tree x={588} y={687} gone />
      <path className="pc-thin" d="M600 697L654 732" />
      <text className="pc-label" x={660} y={736}>
        (E) TREE TO BE REMOVED
      </text>
      <text className="pc-street" x={420} y={752} textAnchor="middle">
        ALDER STREET
      </text>

      <NorthArrow x={86} y={672} />
      <ScaleBar x={60} y={732} />
    </g>
  );
}

/** The ground floor: lobby and shop at the street, two stairs, and the rooms at the back. */
function GroundFloor() {
  return (
    <g>
      <text className="pc-street" x={96} y={372} transform="rotate(-90 96 372)" textAnchor="middle">
        ALDER STREET
      </text>

      <rect className="pc-own" x={160} y={250} width={600} height={245} />
      {/* The rooms. */}
      <g className="pc-wall-in">
        <path d="M160 320H632" />
        <path d="M330 250V320M400 250V320M440 250V320" />
        <path d="M440 320V495M540 320V495M632 250V495" />
      </g>
      <Stair x={330} y={250} w={70} h={70} />
      <Stair x={562} y={250} w={70} h={70} />
      <rect className="pc-wall-in" x={404} y={256} width={32} height={40} />
      <path className="pc-thin" d="M404 256L436 296M436 256L404 296" />

      {/* The way in: a level door from the sidewalk, and the shop's glass front. */}
      <path className="pc-gap" d="M160 268V302" />
      <Door x={160} y={302} size={34} turn={90} />
      <path className="pc-solid" d="M126 285H150M144 280L151 285L144 290" />
      <text className="pc-label" x={70} y={262}>
        LEVEL ENTRY
      </text>
      <path className="pc-glass" d="M160 350V470" />

      <Door x={365} y={320} size={22} />
      <Door x={597} y={320} size={22} />
      <Door x={490} y={320} size={20} />

      {[
        ['LOBBY', 245, 290],
        ['STAIR 1', 365, 240],
        ['STAIR 2', 597, 240],
        ['CORRIDOR', 501, 290],
        ['SHOP', 300, 412],
        ['BIKES', 490, 412],
        ['TRASH', 586, 412],
        ['STORAGE', 696, 380],
      ].map(([name, x, y]) => (
        <text key={name} className="pc-label" x={x} y={y} textAnchor="middle">
          {name}
        </text>
      ))}

      <Dim x1={365} y1={214} x2={597} y2={214} label="38′-0″" />
      <Dim x1={160} y1={530} x2={760} y2={530} label="98′-0″" dy={30} />
      <Dim x1={792} y1={250} x2={792} y2={495} label="40′-0″" />

      <NorthArrow x={86} y={672} />
      <ScaleBar x={60} y={732} />
    </g>
  );
}

/** The front elevation, on Alder Street: five storeys, the parapet over the roof, the height limit as a dashed line. */
function FrontElevation() {
  const floors = [535, 478, 421, 364];
  const bands = [478, 421, 364, 306];
  const windows = [352, 424, 496, 568];
  return (
    <g>
      {/* The neighbours, as outlines. */}
      <path className="pc-dash" d="M120 640V420H326V640M634 640V380H900V640" />

      <rect className="pc-own" x={330} y={306} width={300} height={334} />
      <rect className="pc-own" x={326} y={280} width={308} height={26} />
      <g className="pc-thin" strokeDasharray="4 4">
        {floors.map((y) => (
          <path key={y} d={`M330 ${y}H630`} />
        ))}
      </g>
      {bands.map((top, row) => (
        <g key={top}>
          {windows.map((x) => (
            <rect key={x} className="pc-opening" x={x} y={top + 14} width={40} height={30} />
          ))}
          <text className="pc-label" x={318} y={top + 32} textAnchor="end">
            {`L${row + 2}`}
          </text>
        </g>
      ))}
      {/* The shop front, its awning and the lobby door. */}
      <rect className="pc-opening" x={392} y={560} width={222} height={80} />
      <path className="pc-thin" d="M466 560V640M540 560V640" />
      <rect className="pc-opening" x={346} y={570} width={34} height={70} />
      <path className="pc-wall-in" d="M340 548H620" />
      <text className="pc-label" x={318} y={604} textAnchor="end">
        L1
      </text>

      <path className="pc-ground" d="M110 640H910" />
      <text className="pc-label" x={480} y={662} textAnchor="middle">
        GRADE 0′-0″
      </text>

      {/* The limit zoning sets, and the one height the drawing gives. */}
      <path className="pc-limit" d="M296 302.5H700" />
      <text className="pc-label" x={706} y={299}>
        HEIGHT LIMIT 45′-0″
      </text>
      <Dim x1={672} y1={640} x2={672} y2={306} label="44′-6″ ROOF" />

      <NorthArrow x={86} y={672} />
      <ScaleBar x={60} y={732} />
    </g>
  );
}

const DRAWINGS: Record<SheetId, () => ReactNode> = {
  a1: SitePlan,
  a2: GroundFloor,
  a3: FrontElevation,
};

/**
 * One sheet of the plan set: the paper, the drawing, the project's name over it, and the title block at its right
 * edge. Drawn in sheet units; whoever shows it sets its size.
 */
export function SheetArt({ id, className }: { id: SheetId; className?: string }) {
  const sheet = SHEETS.find((item) => item.id === id) ?? SHEETS[0];
  const Drawing = DRAWINGS[sheet.id];
  return (
    <svg className={className} viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} aria-hidden>
      <rect className="pc-paper" width={SHEET_W} height={SHEET_H} rx={4} />
      <rect className="pc-frame" x={20} y={20} width={1160} height={760} />

      <g key={sheet.id} className="pc-art">
        <text className="pc-title" x={56} y={78}>
          {PROJECT.address.toUpperCase()}
        </text>
        <text className="pc-lede" x={56} y={102}>
          {`${PROJECT.city} · ${sheet.name}`}
        </text>
        <Drawing />

        {/* The title block. */}
        <path className="pc-frame" d="M1000 20V780M1000 96H1180M1000 230H1180M1000 640H1180" />
        <text className="pc-label" x={1016} y={52}>
          VARGA STUDIO
        </text>
        <text className="pc-label pc-faint" x={1016} y={68}>
          ARCHITECTURE
        </text>
        <text className="pc-block" x={1016} y={124}>
          {PROJECT.address}
        </text>
        <text className="pc-label pc-faint" x={1016} y={142}>
          {PROJECT.city.toUpperCase()}
        </text>
        <text className="pc-label pc-faint" x={1016} y={158}>
          PARCEL 0613-027
        </text>
        <text className="pc-label" x={1016} y={198}>
          PERMIT SET
        </text>
        <text className="pc-label pc-faint" x={1016} y={214}>
          ROUND 2 · 28 NOV 2026
        </text>
        <text className="pc-block" x={1016} y={672}>
          {sheet.name.toUpperCase()}
        </text>
        <text className="pc-label pc-faint" x={1016} y={690}>
          {sheet.id === 'a3' ? '1/8″ = 1′-0″' : '1/16″ = 1′-0″'}
        </text>
        <text className="pc-number" x={1016} y={756}>
          {sheet.number}
        </text>
      </g>
    </svg>
  );
}
