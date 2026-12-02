// Server-rendered SVG charts in thin line art. Pure functions of their props.

export type ChartItem = { key: string; text: string; deg: string | null; title: string };
type Props = {
  itemsBySign: ChartItem[][]; // index 0 = Aries
  lagnaSign: number; // 1-12; house 1 (North) / marked cell (South)
  signLabel: (sign: number) => string;
  lagnaMarked: boolean; // false when the lagna is a stand-in (unknown birth time)
  label: string; // accessible name and South centre title
};

const S = 400;
const LINE = { stroke: "var(--accent)", strokeWidth: 1, fill: "none", vectorEffect: "non-scaling-stroke" as const };

function Items({ items, cx, cy, cols }: { items: ChartItem[]; cx: number; cy: number; cols: number }) {
  const rows = Math.ceil(items.length / cols);
  const lh = 17;
  return (
    <g fontSize={13} fill="var(--fg)" textAnchor="middle">
      {items.map((it, i) => {
        const r = Math.floor(i / cols);
        const inRow = Math.min(cols, items.length - r * cols);
        const c = i % cols;
        const x = cx + (c - (inRow - 1) / 2) * 44;
        const y = cy + (r - (rows - 1) / 2) * lh + 4;
        return (
          <text key={it.key} x={x} y={y} data-item={it.key}>
            <title>{it.title}</title>
            {it.text}
            {it.deg && (
              <tspan className="deg" fontSize={9} fill="var(--muted)" dx={1} dy={-4}>
                {it.deg}
              </tspan>
            )}
          </text>
        );
      })}
    </g>
  );
}

// North Indian: houses fixed (1 = top diamond, counter-clockwise), signs rotate with the lagna.
const NORTH = [
  // [planet centre x, y, columns, sign-number x, y]
  [200, 100, 3, 200, 186],
  [100, 34, 3, 100, 88],
  [34, 100, 1, 88, 104],
  [100, 200, 3, 186, 204],
  [34, 300, 1, 88, 304],
  [100, 366, 3, 100, 320],
  [200, 300, 3, 200, 222],
  [300, 366, 3, 300, 320],
  [366, 300, 1, 312, 304],
  [300, 200, 3, 214, 204],
  [366, 100, 1, 312, 104],
  [300, 34, 3, 300, 88],
] as const;

export function NorthChart({ itemsBySign, lagnaSign, signLabel, label }: Props) {
  return (
    <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={label} data-chart="north" className="w-full">
      <rect x={0.5} y={0.5} width={S - 1} height={S - 1} rx={6} {...LINE} />
      <path d={`M0 0L${S} ${S}M${S} 0L0 ${S}M200 0L${S} 200L200 ${S}L0 200Z`} {...LINE} />
      {NORTH.map(([px, py, cols, sx, sy], h) => {
        const sign = ((lagnaSign - 1 + h) % 12) + 1;
        return (
          <g key={h} data-house={h + 1} data-sign={sign}>
            <text x={sx} y={sy} fontSize={11} fill="var(--accent)" textAnchor="middle">
              {signLabel(sign)}
            </text>
            <Items items={itemsBySign[sign - 1]} cx={px} cy={py} cols={cols} />
          </g>
        );
      })}
    </svg>
  );
}

// South Indian: signs fixed (Pisces top-left, clockwise), lagna cell marked with a diagonal.
const SOUTH_CELL: [number, number][] = [
  [1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0],
]; // prettier-ignore

export function SouthChart({ itemsBySign, lagnaSign, signLabel, lagnaMarked, label }: Props) {
  const c = S / 4;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label={label} data-chart="south" className="w-full">
      <rect x={0.5} y={0.5} width={S - 1} height={S - 1} rx={6} {...LINE} />
      <path
        d={`M${c} 0V${S}M${3 * c} 0V${S}M0 ${c}H${S}M0 ${3 * c}H${S}M${2 * c} 0V${c}M${2 * c} ${3 * c}V${S}M0 ${2 * c}H${c}M${3 * c} ${2 * c}H${S}`}
        {...LINE}
      />
      <rect x={c} y={c} width={2 * c} height={2 * c} fill="var(--card)" stroke="none" />
      <text x={S / 2} y={S / 2 + 5} textAnchor="middle" fontSize={15} fill="var(--accent)" className="font-heading">
        {label}
      </text>
      {SOUTH_CELL.map(([col, row], i) => {
        const sign = i + 1;
        const x = col * c;
        const y = row * c;
        return (
          <g key={sign} data-sign={sign}>
            <text x={x + c - 6} y={y + 14} fontSize={10} fill="var(--accent)" textAnchor="end">
              {signLabel(sign)}
            </text>
            {lagnaMarked && sign === lagnaSign && <path d={`M${x} ${y + 26}L${x + 26} ${y}`} {...LINE} data-lagna />}
            <Items items={itemsBySign[sign - 1]} cx={x + c / 2} cy={y + c / 2 + 6} cols={2} />
          </g>
        );
      })}
    </svg>
  );
}
