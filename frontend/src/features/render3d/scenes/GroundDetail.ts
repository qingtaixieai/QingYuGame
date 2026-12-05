import { BufferGeometry, LineSegments, Vector3, type LineBasicMaterial } from 'three';
import { hexToGround } from '../picking/hex';
import type { RenderFrame } from '../contracts/frame';
/** Continuous world-aligned planks, clipped to actual floor cells rather than repeating tile decals. */
export function groundDetail(frame: RenderFrame, material: LineBasicMaterial) {
    if (frame.level !== 3)
        return null;
    const points: Vector3[] = [], wood = new Set(['floor', 'lobby', 'lounge', 'reception']);
    for (const cell of frame.cells) {
        if (!wood.has(cell.terrain))
            continue;
        const p = hexToGround(cell, frame.layout), vertices = Array.from({ length: 6 }, (_, i) => ({ x: p.x + Math.cos(i * Math.PI / 3), z: p.z + Math.sin(i * Math.PI / 3) }));
        for (let z = Math.ceil((p.z - .87) / .35) * .35; z <= p.z + .87; z += .35) {
            const intersections: number[] = [];
            for (let i = 0; i < 6; i++) {
                const a = vertices[i], b = vertices[(i + 1) % 6];
                if (z < Math.min(a.z, b.z) || z > Math.max(a.z, b.z) || Math.abs(b.z - a.z) < 1e-8)
                    continue;
                intersections.push(a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z));
            }
            if (intersections.length >= 2)
                points.push(new Vector3(Math.min(...intersections), .006, z), new Vector3(Math.max(...intersections), .006, z));
        }
    }
    return points.length ? new LineSegments(new BufferGeometry().setFromPoints(points), material) : null;
}
