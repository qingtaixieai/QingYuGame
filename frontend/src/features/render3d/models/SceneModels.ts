import { Group, Mesh, InstancedMesh, CylinderGeometry, Matrix4, type BufferGeometry, type Material } from 'three';
import { hexToGround } from '../picking/hex.ts';
import type { ModelLibrary } from './ModelLibrary';
import type { RenderProp } from '../contracts/frame';
/** Batch static pieces inside a movable/cutaway group without merging logical footprints. */
function batchPieces(group: Group) {
    const batches = new Map<string, {
        geometry: BufferGeometry;
        material: Material;
        matrices: Matrix4[];
    }>();
    group.updateMatrixWorld(true);
    group.traverse(node => {
        if (!(node instanceof Mesh))
            return;
        const material = node.material as Material, key = node.geometry.uuid + ':' + material.uuid;
        const batch: {
            geometry: BufferGeometry;
            material: Material;
            matrices: Matrix4[];
        } = batches.get(key) ?? { geometry: node.geometry, material, matrices: [] };
        batch.matrices.push(node.matrixWorld.clone());
        batches.set(key, batch);
    });
    group.clear();
    for (const value of batches.values()) {
        const mesh = new InstancedMesh(value.geometry, value.material, value.matrices.length);
        value.matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
    }
}
export function createSceneModel(library: ModelLibrary, prop: RenderProp) {
    if (prop.kind === 'wall') {
        const group = library.create('wall'), p = hexToGround(prop.cell, 'local'), length = Math.hypot(p.x, p.z) || 1, nx = -p.x / length, nz = -p.z / length, yaw = Math.atan2(nx, nz), seed = Math.abs(prop.cell.q * 7 + prop.cell.r * 13) % 4;
        const trim = library.part(group, '#9a8058', [.78, .08, .06], [nx * .9, 1.18, nz * .9]);
        trim.rotation.y = yaw;
        if (seed < 2) {
            const frame = library.part(group, '#9a8058', [.58, .58, .07], [nx * .9, .78, nz * .9]);
            frame.rotation.y = yaw;
            const pane = library.part(group, '#d5b56e', [.44, .43, .075], [nx * .92, .78, nz * .92]);
            pane.rotation.y = yaw;
        }
        else if (seed === 2) {
            const shelf = library.part(group, '#8e714d', [.65, .1, .28], [nx * .77, .47, nz * .77]);
            shelf.rotation.y = yaw;
            for (const side of [-1, 1])
                library.part(group, side < 0 ? '#7c9978' : '#c5b085', [.13, .22, .14], [nx * .78 + nz * side * .16, .62, nz * .78 - nx * side * .16]);
        }
        else {
            library.part(group, '#8b704c', [.08, .23, .08], [nx * .92, .95, nz * .92]);
            library.part(group, '#e3bc70', [.12, .16, .12], [nx * .94, 1.13, nz * .94], 'sphere');
        }
        batchPieces(group);
        return group;
    }
    if (prop.kind !== 'building-cluster' || !prop.footprint?.length)
        return library.create(prop.kind);
    const group = new Group(), structure = new Group(), roof = new Group();
    roof.name = 'roof';
    const anchor = hexToGround(prop.cell, 'local'), points = prop.footprint.map(h => { const p = hexToGround(h, 'local'); return { x: p.x - anchor.x, z: p.z - anchor.z }; });
    const geometry = library.geometry('wall-hex', () => new CylinderGeometry(1, 1, 1, 6));
    for (const p of points) {
        const wall = new Mesh(geometry, library.material('#e1d6bd'));
        wall.rotation.y = Math.PI / 6;
        wall.scale.y = 1.8;
        wall.position.set(p.x, .9, p.z);
        structure.add(wall);
    }
    const minX = Math.min(...points.map(p => p.x)) - .96, maxX = Math.max(...points.map(p => p.x)) + .96, minZ = Math.min(...points.map(p => p.z)) - .89, maxZ = Math.max(...points.map(p => p.z)) + .89;
    const width = maxX - minX + .15, depth = maxZ - minZ + .15, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, rise = Math.min(.8, width * .25), angle = Math.atan2(rise, width / 2), slope = Math.hypot(width / 2, rise);
    for (const sign of [-1, 1]) {
        const panel = library.part(roof, sign < 0 ? '#557f77' : '#416f6e', [slope + .08, .13, depth], [cx + sign * width / 4, 1.8 + rise / 2, cz]);
        panel.rotation.z = -sign * angle;
        for (let z = minZ; z <= maxZ; z += .38) {
            const trim = library.part(roof, '#72958a', [slope + .1, .025, .035], [cx + sign * width / 4, 1.88 + rise / 2, z]);
            trim.rotation.z = -sign * angle;
        }
    }
    library.part(roof, '#638c7e', [.12, .1, depth + .16], [cx, 1.86 + rise, cz]);
    const occupied = new Set(prop.footprint.map(h => `${h.q},${h.r}`)), neighbors = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
    prop.footprint.forEach((h, index) => {
        for (const [q, r] of neighbors) {
            if (occupied.has(`${h.q + q},${h.r + r}`))
                continue;
            const p = points[index], n = hexToGround({ q, r }, 'local'), nx = n.x / Math.sqrt(3), nz = n.z / Math.sqrt(3), yaw = Math.atan2(nx, nz);
            const frame = library.part(structure, '#8b7050', [.4, .5, .06], [p.x + nx * .88, 1.04, p.z + nz * .88]);
            frame.rotation.y = yaw;
            const pane = library.part(structure, '#d5b56e', [.29, .37, .065], [p.x + nx * .9, 1.04, p.z + nz * .9]);
            pane.rotation.y = yaw;
        }
    });
    batchPieces(structure);
    batchPieces(roof);
    group.add(structure, roof);
    return group;
}
