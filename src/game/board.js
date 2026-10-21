const RESOURCES = [
    ...Array(4).fill("wood"),
    ...Array(4).fill("wheat"),
    ...Array(4).fill("sheep"),
    ...Array(4).fill("brick"),
    ...Array(4).fill("ore"),
    "desert",
];
const NUMBERS = [2,3,3,4,4,5,5,6,6,8,8,9,9,10,10,11,11,12];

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

//create the board
export function createBoard() {
    const resources = shuffle(RESOURCES);
    const numbers = shuffle(NUMBERS);
    return hexCoords().map(({q,r},i) => ({
        id: `${q},${r}`,
        q,
        r,
        resource: resources[i],
        number: resources[i] === 'desert' ? null : numbers.pop(),
    }));
}