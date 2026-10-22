import { hexToPixel, hexCorners } from "../game/hex";

const COLORS = {
  wood:   ["#3ca742", "#216424"],
  wheat:  ["#fcf264", "#b9a321"],
  sheep:  ["#c0e990", "#78a148"],
  brick:  ["#ee6631", "#853b1e"],
  ore:    ["#dee1e2", "#687175"],
  desert: ["#ffc86f", "#a16d19"],
};

export default function Board({ hexes }) {
  return (
    <svg viewBox="-230 -210 460 420" className="board">
      <defs>
        {Object.entries(COLORS).map(([resource, [from, to]]) => (
          <linearGradient
            key={resource}
            id={`grad-${resource}`}
            x1="0%" y1="0%" x2="100%" y2="100%"
          >
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        ))}
      </defs>

      {hexes.map(h => {
        const { x, y } = hexToPixel(h.q, h.r);
        const points = hexCorners(x, y).map(p => p.join(',')).join(' ');
        return (
          <g key={h.id}>
            <polygon
              points={points}
              fill={`url(#grad-${h.resource})`}
              stroke="#333"
              strokeWidth="5"
            />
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
        );
      })}
    </svg>
  );
}