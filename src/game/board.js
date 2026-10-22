const RESOURCES = [
    ...Array(4).fill("wood"),
    ...Array(4).fill("wheat"),
    ...Array(4).fill("sheep"),
    ...Array(3).fill("brick"),
    ...Array(3).fill("ore"),
    "desert",
];
const NUMBERS = [2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12];
const PORTS = [...Array(4).fill("three"), "wood", "wheat", "sheep", "brick", "ore"];
const DEVS = [...Array(14).fill("knight"), ...Array(5).fill("vp"), ...Array(2).fill("rb"), ...Array(2).fill("mono"), ...Array(2).fill("yop")];

//shuffle given array using fisher-yates alg
function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i],a[j]] = [a[j], a[i]];
    }
    return a;
}

//create axial coordinates for each tile/hex
function hexCoords(radius = 2) { //5 tiles wide leads to possible q values of -2, -1, 0, 1, 2 
    const coords = []
    for (let q = -radius; q <= radius; q++) {
        for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) {
            coords.push({q,r});
        }
    }
    return coords;
}

//return array with all necessary board information mapped to hexes
export function createBoard() {
    const resources = shuffle(RESOURCES);
    const numbers = shuffle(NUMBERS);
    const ports = shuffle(PORTS);
    const devs = shuffle(DEVS);
    const board = hexCoords().map(({q,r},i) => ({
        id: `${q},${r}`,
        q,
        r,
        resource: resources[i],
        number: resources[i] === 'desert' ? null : numbers.pop(),
    }));

    return board
}
