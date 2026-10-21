import { hexToPixel, hexCorners } from "../game/hex";

const COLORS = {
    wood: 'url(wood)', wheat: '#f9a825', sheep: '#9ccc65',
    brick: '#c0562b', ore: '#78909c', desert: '#e6d3a3',
}

export default function Board({ hexes }) {
  return (
    <svg viewBox="-230 -210 460 420" className="board">
      {hexes.map(h => {
        const { x, y } = hexToPixel(h.q, h.r)
        const points = hexCorners(x, y).map(p => p.join(',')).join(' ')
        return (
          <g key={h.id}>
            <defs>
                <linearGradient id="wood" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#3ca742" />
                    <stop offset="100%" stop-color="#216424" />
                </linearGradient>
                <linearGradient id="wheat" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ffc86f" />
                    <stop offset="100%" stop-color="#a16d19" />
                </linearGradient>
                <linearGradient id="sheep" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#c0e990" />
                    <stop offset="100%" stop-color="#78a148" />
                </linearGradient>
                <linearGradient id="brick" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#ee6631" />
                    <stop offset="100%" stop-color="#853b1e" />
                </linearGradient>
                <linearGradient id="ore" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#dee1e2" />
                    <stop offset="100%" stop-color="#687175" />
                </linearGradient>
                <linearGradient id="desert" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="#8f661a" />
                    <stop offset="100%" stop-color="#5c4a18" />
                </linearGradient>
            </defs>
            <polygon points={points} fill={`url(#${h.resource})`} stroke="#333" strokeWidth="5" />
            {h.number && (
              <>
                <circle cx={x} cy={y} r="16" fill="#f5ecd0" />
                <text
                  x={x} y={y}
                  textAnchor="middle" dominantBaseline="central"
                  className={h.number === 6 || h.number === 8 ? 'hot' : ''}
                >
                  {h.number}
                </text>
              </>
            )}
          </g>
        )
      })}
    </svg>
  )
}