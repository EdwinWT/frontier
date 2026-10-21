import { hexToPixel, hexCorners } from "../game/hex";

const COLORS = {
    wood: '#47bd4d', wheat: '#f9a825', sheep: '#9ccc65',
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
            <polygon points={points} fill={COLORS[h.resource]} stroke="#333" strokeWidth="5" />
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