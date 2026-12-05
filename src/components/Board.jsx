import { hexToPixel, hexCorners } from '../game/hex.js'
import { PIECE_IMAGES, ROBBER_IMAGE } from '../game/assets.js'

const COLORS = {
  wood: ['#3ca742', '#216424'],
  wheat: ['#fcf264', '#b9a321'],
  sheep: ['#c0e990', '#78a148'],
  brick: ['#ee6631', '#853b1e'],
  ore: ['#dee1e2', '#687175'],
  desert: ['#ffc86f', '#a16d19'],
}

// SVG elements need explicit keyboard behavior to act like buttons.
function targetProps(label, activate) {
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': label,
    onClick: activate,
    onKeyDown: (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        activate()
      }
    },
  }
}

export default function Board({
  hexes,
  ports = [],
  graph,
  settlements,
  roads,
  robber,
  legalVertices,
  legalEdges,
  legalHexes,
  vertexAction,
  onVertexClick,
  onEdgeClick,
  onHexClick,
}) {
  const { vertices, edges } = graph
  const line = (id) => {
    const e = edges.get(id)
    const a = vertices.get(e.a)
    const b = vertices.get(e.b)
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  }
  return (
    <svg
      viewBox="-310 -265 620 530"
      className="board"
      role="group"
      aria-label="Game board. Highlighted spots are legal moves."
    >
      <defs>
        {Object.entries(COLORS).map(([resource, [from, to]]) => (
          <linearGradient
            key={resource}
            id={`grad-${resource}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        ))}
      </defs>
      {hexes.map((h) => {
        const { x, y } = hexToPixel(h.q, h.r)
        return (
          <g key={h.id}>
            <polygon
              points={hexCorners(x, y)
                .map((p) => p.join(','))
                .join(' ')}
              fill={`url(#grad-${h.resource})`}
              stroke="#333"
              strokeWidth="2"
            />
            {h.number && (
              <g>
                <circle cx={x} cy={y} r="16" fill="#f5ecd0" />
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  className={h.number === 6 || h.number === 8 ? 'hot' : ''}
                >
                  {h.number}
                </text>
              </g>
            )}
            {h.id === robber && (
              <image
                href={ROBBER_IMAGE}
                x={x - 13}
                y={y - 37}
                width="26"
                height="26"
                pointerEvents="none"
              />
            )}
          </g>
        )
      })}
      {ports.map((port) => {
        const length = Math.hypot(port.x, port.y)
        const x = port.x + (port.x / length) * 44
        const y = port.y + (port.y / length) * 44
        return (
          <g key={port.id} className="port-label" pointerEvents="none">
            {port.vertices.map((id) => {
              const vertex = vertices.get(id)
              return <line key={id} x1={vertex.x} y1={vertex.y} x2={x} y2={y} />
            })}
            <rect x={x - 40} y={y - 15} width="80" height="30" rx="6" />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
              {port.resource ? `${port.resource} 2:1` : 'Any 3:1'}
            </text>
          </g>
        )
      })}
      {Object.entries(roads).map(([id, player]) => {
        const { x1, y1, x2, y2 } = line(id)
        const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI - 90
        return (
          <image
            key={id}
            href={PIECE_IMAGES.road[player]}
            x="-4.5"
            y="-22"
            width="9"
            height="44"
            transform={`translate(${(x1 + x2) / 2} ${(y1 + y2) / 2}) rotate(${angle})`}
            pointerEvents="none"
          />
        )
      })}
      {Object.entries(settlements).map(([id, s]) => {
        const v = vertices.get(id)
        return (
          <image
            key={id}
            href={PIECE_IMAGES[s.type][s.player]}
            x={v.x - 14}
            y={v.y - 14}
            width="28"
            height="28"
            pointerEvents="none"
          />
        )
      })}
      {/* Keep interaction targets above artwork, independent of its size and shape. */}
      {legalHexes.map((id) => {
        const h = hexes.find((hex) => hex.id === id)
        const { x, y } = hexToPixel(h.q, h.r)
        return (
          <polygon
            key={id}
            points={hexCorners(x, y, 44)
              .map((p) => p.join(','))
              .join(' ')}
            className="spot hex-target"
            {...targetProps(`Move robber to ${h.resource} ${h.number ?? ''} at ${id}`, () =>
              onHexClick(id),
            )}
          />
        )
      })}
      {legalEdges.map((id) => (
        <line
          key={id}
          {...line(id)}
          className="spot edge"
          strokeWidth="13"
          {...targetProps(`Build road on ${id}`, () => onEdgeClick(id))}
        />
      ))}
      {legalVertices.map((id) => {
        const v = vertices.get(id)
        return (
          <circle
            key={id}
            cx={v.x}
            cy={v.y}
            r="10"
            className="spot vertex"
            {...targetProps(
              `${vertexAction === 'city' ? 'Upgrade city' : 'Build settlement'} at ${id}`,
              () => onVertexClick(id),
            )}
          />
        )
      })}
    </svg>
  )
}
