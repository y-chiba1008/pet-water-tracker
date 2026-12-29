/**
 * パッケージ裏面の表示の例。配置だけを写し、商品名・ロゴ・写真は省いて、読み取る2か所を強調する。
 */

const TEXT = "#292524";
const WATER = "#0284C7";
const LINE = "#B8AFA8";
const STRONG = { fontSize: 12, fontWeight: 700, fill: TEXT };

const NUTRIENTS = [
  ["たんぱく質", "4.0%以上"],
  ["脂質", "0.2%以上"],
  ["粗繊維", "0.1%以下"],
  ["灰分", "1.8%以下"],
] as const;

const BARCODE_OFFSETS = [0, 4, 7, 13, 16, 22, 25, 28, 34, 39, 42, 48, 51, 56, 62, 66, 70];

function Bar({
  x,
  y,
  width,
  fill = "#E7DFD8",
  height = 4,
}: {
  x: number;
  y: number;
  width: number;
  fill?: string;
  height?: number;
}) {
  return <rect x={x} y={y} width={width} height={height} rx={height / 2} fill={fill} />;
}

function Highlight({ x, y, width }: { x: number; y: number; width: number }) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height="24"
      rx="6"
      fill="#E0F2FE"
      stroke={WATER}
      strokeWidth="2"
    />
  );
}

function Marker({ number, x, y }: { number: number; x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r="9" fill={WATER} />
      <text x={x} y={y + 4} textAnchor="middle" fill="#fff" fontWeight="700">
        {number}
      </text>
    </>
  );
}

export function PackageLabelArt() {
  return (
    <svg
      className="w-full max-w-[360px] self-center rounded-xl bg-[#FAF7F2]"
      viewBox="0 0 320 372"
      fontSize="11"
      fill="#78716C"
      role="img"
      aria-label="パッケージ裏面の例。左下の枠の「内容量 40g」と、右の「保証成分値」の表の「水分 93.5%以下」を囲んで示しています。"
    >
      <rect x="10" y="10" width="300" height="352" rx="14" fill="#FBD5DC" />
      <path d="M10 62l10 8l-10 8ZM310 62l-10 8l10 8Z" fill="#FAF7F2" />
      <rect x="32" y="26" width="138" height="44" rx="4" fill="#E9CF7A" />
      <rect x="32" y="70" width="138" height="24" rx="4" fill="#D9606A" />
      <Bar x={46} y={42} width={76} fill="#fff" height={12} />
      <Bar x={52} y={79} width={56} fill="#fff" height={7} />
      <path d="M222 92q-6-34 4-58l16 16h22l16-16q10 24 4 58Z" fill="#fff" />
      <rect x="22" y="104" width="276" height="248" rx="14" fill="#fff" />
      <Bar x={36} y={118} width={150} fill="#F0B8BE" height={6} />
      <Bar x={46} y={130} width={130} fill="#F0B8BE" height={6} />
      <Bar x={36} y={142} width={160} fill="#F0B8BE" height={6} />
      <rect x="216" y="115" width="68" height="34" rx="4" fill="none" stroke="#D9606A" />
      <text x="250" y="137" textAnchor="middle" fontSize="15" fontWeight="700" fill="#C2414B">
        国産品
      </text>

      <rect x="34" y="162" width="126" height="126" fill="none" stroke={LINE} />
      <text x="42" y="180">
        ●原材料名
      </text>
      {[108, 108, 96, 108, 64].map((width, index) => (
        <Bar key={index} x={42} y={188 + index * 11} width={width} />
      ))}
      <Highlight x={40} y={248} width={114} />
      <text x="46" y="264" {...STRONG}>
        ●内容量：40g
      </text>
      <Marker number={1} x={154} y={248} />
      <Bar x={42} y={278} width={92} />

      <rect x="170" y="162" width="116" height="164" fill="none" stroke={LINE} />
      <text x="228" y="180" textAnchor="middle" fontWeight="700" fill={TEXT}>
        保証成分値
      </text>
      <line x1="170" x2="286" y1="188" y2="188" stroke={LINE} />
      {NUTRIENTS.map(([name, value], index) => (
        <g key={name}>
          <text x="177" y={206 + index * 18}>
            {name}
          </text>
          <text x="279" y={206 + index * 18} textAnchor="end">
            {value}
          </text>
        </g>
      ))}
      <Highlight x={173} y={266} width={110} />
      <text x="178" y="282" {...STRONG}>
        水分
      </text>
      <text x="278" y="282" textAnchor="end" {...STRONG}>
        93.5%以下
      </text>
      <Marker number={2} x={283} y={290} />
      <text x="177" y="310">
        エネルギー
      </text>
      <text x="279" y="310" textAnchor="end">
        約15kcal
      </text>
      {BARCODE_OFFSETS.map((offset, index) => (
        <rect key={offset} x={194 + offset} y="330" width={index % 3 ? 2 : 3} height="17" />
      ))}
    </svg>
  );
}
