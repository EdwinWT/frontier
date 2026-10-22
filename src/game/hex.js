export const HEX_SIZE = 50; 

//return center of hex in pixels when given its axial coordinates
export function hexToPixel(q, r, size = HEX_SIZE) {
    return {
        x: size * Math.sqrt(3) * (q + r / 2),
        y: size * 1.5 * r,
    };
}

//return each of hex's corners when given the center coordinates
export function hexCorners(cx, cy, size = HEX_SIZE) {
    return Array.from({length: 6}, (_, i) => {
        const angle = (Math.PI / 180) * (60 * i - 30);
        return [cx + size * Math.cos(angle), cy + size * Math.sin(angle)];
    });
}