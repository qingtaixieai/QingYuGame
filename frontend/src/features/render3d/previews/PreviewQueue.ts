import { terrainColor } from '../assets/terrainPalette';
import { WebGLRenderer, Scene, OrthographicCamera, HemisphereLight, DirectionalLight, Group, Mesh, Box3, Vector3, CylinderGeometry } from 'three';
import { ModelLibrary } from '../models/ModelLibrary';
import { actorModel, weaponModel } from '../models/ActorModel';
import { PreviewCache } from './PreviewCache';
import type { RenderActor } from '../contracts/frame';
export type PreviewSpec = {
    kind: string;
    code: string;
    actor?: RenderActor;
};
const cache = new PreviewCache(), pending = new Map<string, Promise<string>>();
let chain = Promise.resolve(), idle: ReturnType<typeof setTimeout> | undefined;
let renderer: WebGLRenderer | undefined, library: ModelLibrary | undefined;
function release() { renderer?.forceContextLoss(); renderer?.dispose(); library?.dispose(); renderer = undefined; library = undefined; }
function item(lib: ModelLibrary, code: string) {
    if (/axe|spear|flail|bow|sword|pick|claw/.test(code))
        return weaponModel(lib, code);
    const g = new Group();
    if (code.endsWith('_coin')) {
        const disk = lib.part(g, /gold/.test(code) ? '#d3b364' : /silver/.test(code) ? '#bcc6c1' : '#b38a62', [.55, .08, .55], [0, .08, 0], 'cylinder');
        disk.rotation.x = .4;
    }
    else if (/arrow/.test(code)) {
        lib.part(g, '#93744f', [.035, .8, .035], [0, .4, 0]);
        lib.part(g, '#bec6b5', [.12, .2, .08], [0, .9, 0], 'cone');
    }
    else if (/shield|buckler/.test(code)) {
        lib.part(g, '#577866', [.52, .7, .1], [0, .4, 0]);
        lib.part(g, '#c1b17e', [.56, .06, .14], [0, .4, .02]);
    }
    else if (/armor/.test(code)) {
        lib.part(g, '#738b79', [.5, .6, .25], [0, .35, 0]);
        for (const x of [-.3, .3])
            lib.part(g, '#b7af8b', [.18, .15, .3], [x, .63, 0]);
    }
    else if (/potion|antidote/.test(code)) {
        lib.part(g, /antidote/.test(code) ? '#7ea173' : '#bc876b', [.3, .35, .3], [0, .2, 0], 'sphere');
        lib.part(g, '#bfa474', [.12, .17, .12], [0, .46, 0], 'cylinder');
    }
    else if (code === 'wood') {
        for (const x of [-.12, .12]) {
            const log = lib.part(g, '#93744f', [.15, .75, .15], [x, .14, 0], 'cylinder');
            log.rotation.z = Math.PI / 2;
        }
    }
    else if (/bread|meat|hide|cloth|bandage/.test(code))
        lib.part(g, /bread|meat/.test(code) ? '#b89a69' : '#d8ccb1', [.65, .23, .4], [0, .15, 0], 'sphere');
    else
        return lib.create(/stone|ore/.test(code) ? 'stone' : code);
    return g;
}
function build(lib: ModelLibrary, spec: PreviewSpec) {
    if (spec.actor)
        return actorModel(lib, spec.actor, 2, true);
    if (spec.kind === 'items' || spec.kind === 'recipes')
        return item(lib, spec.code);
    if (spec.kind === 'monsters')
        return actorModel(lib, { id: 'preview', name: '', q: 0, r: 0, color: '#8b7755', hp: 1, maxHp: 1, life: 'alive', kind: 'monster', species: spec.code, weapon: spec.code === 'bully' ? 'axe' : 'claws' }, 2, true);
    const group = new Group();
    if (spec.kind === 'terrain') {
        const tile = new Mesh(lib.geometry('preview-hex', () => new CylinderGeometry(1, 1, .14, 6)), lib.material(terrainColor(spec.code)));
        group.add(tile);
        return group;
    }
    return lib.create(({ gather: 'tree', craft: 'workbench', loot: 'pile', rest: 'bed', shop: 'shelf', ferry: 'boat' } as Record<string, string>)[spec.code] ?? 'doorway');
}
/** One serial renderer for every visible card, equipment icon and portrait. */
export function preview(spec: PreviewSpec) {
    const a = spec.actor, key = 'models-v1:' + JSON.stringify([spec.kind, spec.code, a?.color, a?.kind, a?.species, a?.weapon, a?.life, a?.shieldRaised]), hit = cache.get(key);
    if (hit)
        return Promise.resolve(hit);
    const running = pending.get(key);
    if (running)
        return running;
    const result = chain.then(async () => {
        if (idle)
            clearTimeout(idle);
        await new Promise<void>(r => requestAnimationFrame(() => r()));
        renderer ??= new WebGLRenderer({ alpha: true, antialias: true });
        library ??= new ModelLibrary();
        renderer.setSize(168, 152, false);
        const scene = new Scene(), camera = new OrthographicCamera(-1.3, 1.3, 1.18, -1.18, .01, 100), model = build(library, spec);
        scene.add(model);
        model.updateMatrixWorld(true);
        const bounds = new Box3().setFromObject(model), center = bounds.getCenter(new Vector3()), size = bounds.getSize(new Vector3()), scale = 1.7 / Math.max(.1, size.x, size.y, size.z);
        model.position.sub(center);
        model.scale.multiplyScalar(scale);
        model.position.multiplyScalar(scale);
        camera.position.set(2.8, 2.3, 3.2);
        camera.lookAt(0, 0, 0);
        scene.add(new HemisphereLight('#fff4dd', '#849d91', 2));
        const sun = new DirectionalLight('#fff1db', 1.5);
        sun.position.set(-3, 5, 4);
        scene.add(sun);
        try {
            renderer.render(scene, camera);
            const picture = renderer.domElement.toDataURL('image/png');
            cache.set(key, picture);
            return picture;
        }
        finally {
            scene.clear();
            idle = setTimeout(release, 1500);
        }
    });
    pending.set(key, result);
    chain = result.then(() => { }, () => { release(); });
    void result.finally(() => pending.delete(key)).catch(() => { });
    return result;
}
