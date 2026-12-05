import { Group, Mesh } from 'three';
import type { RenderActor } from '../contracts/frame';
import type { ModelLibrary } from './ModelLibrary';
export function actorAppearance(actor: RenderActor, level: number, battle: boolean) {
    return JSON.stringify([actor.color, actor.kind, actor.species, actor.weapon, actor.shieldRaised, actor.life, level, battle]);
}
/** The same equipment appearance builder is used for players, AI and preview models. */
export function weaponModel(library: ModelLibrary, code: string) {
    const g = new Group(), metal = '#b1b9b2', wood = '#8b6943';
    if (/bow/.test(code)) {
        library.part(g, wood, [.055, .8, .055], [0, .4, 0]);
        if (/crossbow/.test(code))
            library.part(g, wood, [.55, .06, .06], [0, .65, 0]);
        else
            for (const sign of [-1, 1]) {
                const limb = library.part(g, wood, [.05, .38, .05], [.08, .4 + sign * .3, 0]);
                limb.rotation.z = sign * .4;
            }
        library.part(g, '#d7d2b6', [.012, .72, .012], [.16, .4, 0]);
    }
    else if (/flail|meteor/.test(code)) {
        library.part(g, wood, [.06, .5, .06], [0, .25, 0]);
        library.part(g, metal, [.035, .36, .035], [.12, .5, 0]);
        library.part(g, '#929c97', [.23, .23, .23], [.15, .7, 0], 'sphere');
    }
    else if (/axe|pick/.test(code)) {
        library.part(g, wood, [.065, .75, .065], [0, .38, 0]);
        library.part(g, metal, [/pick/.test(code) ? .55 : .32, .18, .09], [.08, .7, 0]);
    }
    else if (/spear|pike|lance/.test(code)) {
        library.part(g, wood, [.05, 1.45, .05], [0, .7, 0]);
        library.part(g, metal, [.13, .28, .1], [0, 1.54, 0], 'cone');
    }
    else if (/claw/.test(code)) {
        for (const x of [-.07, 0, .07])
            library.part(g, metal, [.025, .18, .025], [x, .14, .05]);
    }
    else if (!/unarmed|fist/.test(code)) {
        library.part(g, wood, [.07, .22, .07], [0, .11, 0]);
        library.part(g, '#b7a16c', [.28, .045, .08], [0, .23, 0]);
        library.part(g, metal, [.09, .55, .04], [0, .51, 0]);
    }
    return g;
}
export function actorModel(library: ModelLibrary, actor: RenderActor, level: number, battle: boolean) {
    let g: Group;
    if (actor.kind === 'monster' && /boar|wolf|rat|beast|claw/.test(actor.species ?? '')) {
        g = new Group();
        const color = /wolf/.test(actor.species ?? '') ? '#8e9993' : '#927457';
        library.part(g, color, [.65, .45, .85], [0, .46, 0], 'sphere');
        library.part(g, color, [.36, .35, .4], [0, .5, .5], 'sphere');
        for (const x of [-.22, .22])
            for (const z of [-.3, .3])
                library.part(g, '#5f584b', [.1, .3, .12], [x, .15, z]);
        for (const x of [-.12, .12]) {
            library.part(g, color, [.14, .25, .15], [x, .77, .48], 'cone');
            library.part(g, '#302d28', [.035, .035, .035], [x, .58, .82], 'sphere');
        }
        library.shadow(g);
    }
    else {
        g = library.create(actor.kind === 'service' && level === 3 && !battle ? 'service' : 'actor-unarmed', actor.color);
        if (actor.kind !== 'service' || battle) {
            const weapon = weaponModel(library, actor.weapon ?? 'unarmed');
            weapon.position.set(.32, .16, 0);
            g.add(weapon);
        }
    }
    if (actor.shieldRaised)
        library.part(g, '#9aa99c', [.09, .62, .43], [-.36, .55, .12]);
    if (actor.life === 'down') {
        g.rotation.z = Math.PI / 2;
        g.position.y = .22;
    }
    if (actor.life === 'soul') {
        g.scale.setScalar(.85);
        g.userData.soul = true;
        g.traverse(node => { if (node instanceof Mesh)
            node.material = Array.isArray(node.material) ? node.material.map(m => library.ghostMaterial(m)) : library.ghostMaterial(node.material); });
    }
    return g;
}
