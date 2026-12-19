// 연남동·홍대·합정·상수 일러스트 (viewBox 0 0 1000 700). 외부 이미지 없이 SVG 만으로.

const BLOCKS: [number, number, number, number][] = [
  [40, 40, 150, 110], [300, 20, 140, 70], [470, 40, 130, 120], [640, 30, 150, 140], [830, 40, 130, 150],
  [40, 230, 150, 140], [340, 200, 130, 80], [560, 140, 60, 80], [760, 290, 190, 120],
  [380, 400, 160, 120], [600, 380, 120, 110], [40, 420, 170, 90], [420, 560, 150, 60], [820, 450, 140, 60],
]

const TREES: [number, number][] = [
  [205, 70], [255, 112], [315, 150], [372, 205], [418, 245], [232, 330], [700, 200], [560, 520], [880, 230], [120, 560],
  [600, 610], [330, 610], [960, 420],
]

const AREAS: { x: number; y: number; t: string }[] = [
  { x: 120, y: 205, t: '연남동' },
  { x: 700, y: 120, t: '홍대' },
  { x: 150, y: 470, t: '합정' },
  { x: 860, y: 590, t: '상수' },
]

export function NeighbourhoodArt() {
  return (
    <g>
      {/* 털실 바탕 */}
      <rect width="1000" height="700" fill="#fce9e1" />
      <pattern id="map-snow" width="44" height="44" patternUnits="userSpaceOnUse">
        <circle cx="8" cy="10" r="2.2" fill="#fff" opacity="0.9" />
        <circle cx="30" cy="32" r="1.6" fill="#fff" opacity="0.75" />
      </pattern>
      <rect width="1000" height="700" fill="url(#map-snow)" />

      {/* 한강 */}
      <path d="M0 640 C 180 600, 360 680, 560 640 S 860 610, 1000 650 L1000 700 L0 700 Z" fill="#cfe6f2" />
      <path d="M0 648 C 180 608, 360 688, 560 648 S 860 618, 1000 658" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="2 14" strokeLinecap="round" />
      <text x="70" y="684" className="hand" fontSize="22" fill="#5a8aa3">한강</text>

      {/* 큰길 */}
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 395 C 250 380, 520 370, 1000 430" strokeWidth="34" />
        <path d="M500 0 C 510 200, 470 420, 520 700" strokeWidth="30" />
        <path d="M0 175 C 200 190, 260 300, 300 700" strokeWidth="20" />
        <path d="M640 700 C 700 520, 760 380, 1000 260" strokeWidth="22" />
        <path d="M220 0 L 280 175 M720 0 C 720 120, 760 210, 1000 200" strokeWidth="14" />
      </g>
      <g fill="none" stroke="#f3cfc2" strokeLinecap="round" strokeDasharray="4 12" strokeWidth="2.5">
        <path d="M0 395 C 250 380, 520 370, 1000 430" />
        <path d="M500 0 C 510 200, 470 420, 520 700" />
      </g>

      {/* 경의선숲길 */}
      <path d="M150 0 C 230 120, 330 220, 480 280 S 620 330, 700 360" fill="none" stroke="#bfe0c8" strokeWidth="46" strokeLinecap="round" />
      <path d="M150 0 C 230 120, 330 220, 480 280 S 620 330, 700 360" fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="1 12" strokeLinecap="round" opacity="0.9" />
      <text x="290" y="262" className="hand" fontSize="19" fill="#2e7a57" transform="rotate(32 290 262)">경의선숲길</text>

      {/* 눈 덮인 블록 */}
      <g>
        {BLOCKS.map(([x, y, w, h], i) => (
          <g key={i}>
            <rect x={x} y={y + 5} width={w} height={h} rx="20" fill="#f2d3c7" />
            <rect x={x} y={y} width={w} height={h} rx="20" fill="#fff7f2" />
            <path d={`M${x + 8} ${y + 14} q ${w / 4} -16 ${w / 2 - 8} 0 t ${w / 2 - 8} 0`} fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
          </g>
        ))}
      </g>

      {/* 작은 트리 */}
      <g>
        {TREES.map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            <path d="M0 -20 L13 4 L-13 4 Z" fill="#2e7a57" />
            <path d="M0 -12 L9 8 L-9 8 Z" fill="#3b8f68" />
            <path d="M-6 -6 q6 -6 12 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            <rect x="-2" y="8" width="4" height="6" rx="1" fill="#8a5a44" />
            <circle cx="0" cy="-21" r="2.6" fill="#ffc447" />
          </g>
        ))}
      </g>

      {/* 동네 이름 */}
      <g className="display" fontSize="26" fill="#4a2b22" opacity="0.3">
        {AREAS.map((a) => (
          <text key={a.t} x={a.x} y={a.y} textAnchor="middle">
            {a.t}
          </text>
        ))}
      </g>
    </g>
  )
}
