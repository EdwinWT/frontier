import { hexToPixel, hexCorners } from './hex.js'

const RESOURCES = [
  ...Array(4).fill('wood'),
  ...Array(4).fill('wheat'),
  ...Array(4).fill('sheep'),
  ...Array(3).fill('brick'),
  ...Array(3).fill('ore'),
  'desert',
]
const NUMBERS = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]

const round = (v) => Math.round(v * 10) / 10
const key = ([x, y]) => `${round(x)},${round(y)}`

export function buildGraph(hexes) {
  const vertices = new Map()
  const edges = new Map()

  for (const h of hexes) {
    const { x, y } = hexToPixel(h.q, h.r)
    const corners = hexCorners(x, y)
    corners.forEach((c, i) => {
      const vk = key(c)
      if (!vertices.has(vk)) {
        vertices.set(vk, { id: vk, x: c[0], y: c[1], hexes: [], neighbors: new Set() })
      }
      vertices.get(vk).hexes.push(h.id)

      const nk = key(corners[(i + 1) % 6])
      const ek = [vk, nk].sort().join('|')
      if (!edges.has(ek)) edges.set(ek, { id: ek, a: vk, b: nk })
    })
  }

  for (const e of edges.values()) {
    vertices.get(e.a).neighbors.add(e.b)
    vertices.get(e.b).neighbors.add(e.a)
  }
  return { vertices, edges }
}

// Hex numbers run left to right within rows, from the top row to the bottom.
export function createPorts(hexes) {
  const ordered = [...hexes].sort((a, b) => a.r - b.r || a.q - b.q)
  const { vertices, edges } = buildGraph(hexes)
  const locations = [[1], [4, 8], [13, 8], [17], [18, 19], [16, 19], [12], [7, 3], [2, 3]]
  const resources = [null, 'wood', null, 'brick', 'sheep', null, 'wheat', 'ore', null]
  return locations.map((tiles, index) => {
    const ids = tiles.map((number) => ordered[number - 1].id)
    // For a pair, use the first tile's coastal edge at the shared junction.
    const edge = [...edges.values()].find((candidate) => {
      const a = vertices.get(candidate.a)
      const b = vertices.get(candidate.b)
      const shared = a.hexes.filter((id) => b.hexes.includes(id))
      const touching = new Set([...a.hexes, ...b.hexes])
      return (
        shared.length === 1 &&
        shared[0] === ids[0] &&
        touching.size === ids.length &&
        ids.every((id) => touching.has(id))
      )
    })
    const a = vertices.get(edge.a)
    const b = vertices.get(edge.b)
    return {
      id: edge.id,
      vertices: [edge.a, edge.b],
      resource: resources[index],
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    }
  })
}

//shuffle given array using fisher-yates alg
function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

//create axial coordinates for each tile/hex
function hexCoords(radius = 2) {
  //5 tiles wide leads to possible q values of -2, -1, 0, 1, 2
  const coords = []
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
      coords.push({ q, r })
    }
  }
  return coords
}

// axial offsets that indicate adjacency
const DIRS = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
]
const isHot = (h) => h.number === 6 || h.number === 8

function hasAdjacentHot(hexes) {
  const hot = new Set(hexes.filter(isHot).map((h) => h.id))
  return hexes.some((h) => isHot(h) && DIRS.some(([dq, dr]) => hot.has(`${h.q + dq},${h.r + dr}`)))
}

//return array with all necessary board information mapped to hexes
function generateHexes() {
  const resources = shuffle(RESOURCES)
  const numbers = shuffle(NUMBERS)
  return hexCoords().map(({ q, r }, i) => ({
    id: `${q},${r}`,
    q,
    r,
    resource: resources[i],
    number: resources[i] === 'desert' ? null : numbers.pop(),
  }))
}

export function createBoard() {
  let hexes
  do {
    hexes = generateHexes()
  } while (hasAdjacentHot(hexes))
  return hexes
}
