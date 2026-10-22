import { hexToPixel, hexCorners } from '../game/hex'
import { PLAYER_COLORS } from '../game/engine'

const COLORS = {
  wood:   ['#3ca742', '#216424'],
  wheat:  ['#fcf264', '#b9a321'],
  sheep:  ['#c0e990', '#78a148'],
  brick:  ['#ee6631', '#853b1e'],
  ore:    ['#dee1e2', '#687175'],
  desert: ['#ffc86f', '#a16d19'],
}

export default function Board({
  hexes, graph, settlements, roads,
  legalVertices, legalEdges, onVertexClick, onEdgeClick,
}) {
  const { vertices, edges } = graph

  const line = id => {
    const e = edges.get(id)
    const a = vertices.get(e.a)
    const b = vertices.get(e.b)
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }

  return (
    <svg viewBox="-230 -210 460 420" className="board">
      <defs>
        {Object.entries(COLORS).map(([resource, [from, to]]) => (
          <linearGradient key={resource} id={`grad-${resource}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        ))}
      </defs>

      {/* hexes */}
      {hexes.map(h => {
        const { x, y } = hexToPixel(h.q, h.r)
        const points = hexCorners(x, y).map(p => p.join(',')).join(' ')
        return (
          <g key={h.id}>
            <polygon points={points} fill={`url(#grad-${h.resource})`} stroke="#333" strokeWidth="3" />
            {h.number && (
              <>
                <circle cx={x} cy={y} r="16" fill="#f5ecd0" />
                <text x={x} y={y} textAnchor="middle" dominantBaseline="central"
                      className={h.number === 6 || h.number === 8 ? 'hot' : ''}>
                  {h.number}
                </text>
              </>
            )}
          </g>
        )
      })}

      {/* placed roads: dark outline, then player color on top */}
      {Object.entries(roads).map(([id, player]) => (
        <g key={id}>
          <line {...line(id)} stroke="#222" strokeWidth="10" strokeLinecap="round" />
          <line {...line(id)} stroke={PLAYER_COLORS[player]} strokeWidth="6" strokeLinecap="round" />
        </g>
      ))}

      {/* clickable road spots */}
      {legalEdges.map(id => (
        <line key={id} {...line(id)} className="spot edge" strokeWidth="10"
              onClick={() => onEdgeClick(id)} />
      ))}

      {/* placed settlements */}
      {Object.entries(settlements).map(([id, s]) => {
        const v = vertices.get(id)
        return (
          <circle key={id} cx={v.x} cy={v.y} r="9"
                  fill={PLAYER_COLORS[s.player]} stroke="#222" strokeWidth="2.5" />
        )
      })}

      {/* clickable settlement spots */}
      {legalVertices.map(id => {
        const v = vertices.get(id)
        return (
          <circle key={id} cx={v.x} cy={v.y} r="8" className="spot vertex"
                  onClick={() => onVertexClick(id)} />
        )
      })}
    </svg>
  )
}