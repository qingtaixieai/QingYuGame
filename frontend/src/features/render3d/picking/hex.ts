import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three';
export type GridLayout = 'world' | 'local';
type Hex = {
    q: number;
    r: number;
};
export function hexToGround(h: Hex, layout: GridLayout) {
    return layout === 'world' ? { x: Math.sqrt(3) * (h.q + h.r / 2), z: 1.5 * h.r } : { x: 1.5 * h.q, z: Math.sqrt(3) * (h.r + h.q / 2) };
}
export function groundToHex(p: {
    x: number;
    z: number;
}, layout: GridLayout): Hex {
    const qf = layout === 'world' ? p.x / Math.sqrt(3) - p.z / 3 : p.x / 1.5;
    const rf = layout === 'world' ? p.z / 1.5 : p.z / Math.sqrt(3) - qf / 2;
    let q = Math.round(qf), r = Math.round(rf);
    const sf = -qf - rf, s = Math.round(sf);
    const dq = Math.abs(q - qf), dr = Math.abs(r - rf), ds = Math.abs(s - sf);
    if (dq > dr && dq > ds)
        q = -r - s;
    else if (dr > ds)
        r = -q - s;
    return { q: q || 0, r: r || 0 };
}
export function screenPoint(p: {
    x: number;
    y: number;
}, rect: {
    left: number;
    top: number;
    width: number;
    height: number;
}) {
    if (rect.width <= 0 || rect.height <= 0 || p.x < rect.left || p.y < rect.top || p.x > rect.left + rect.width || p.y > rect.top + rect.height)
        return null;
    return { x: 2 * (p.x - rect.left) / rect.width - 1, y: 1 - 2 * (p.y - rect.top) / rect.height };
}
const floor = new Plane(new Vector3(0, 1, 0), 0);
export function pickGround(camera: Camera, point: {
    x: number;
    y: number;
} | null) {
    if (!point)
        return null;
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(point.x, point.y), camera);
    return ray.ray.intersectPlane(floor, new Vector3());
}
export const dragIsClick = (start: {
    x: number;
    y: number;
}, end: {
    x: number;
    y: number;
}) => Math.hypot(end.x - start.x, end.y - start.y) <= 6;
