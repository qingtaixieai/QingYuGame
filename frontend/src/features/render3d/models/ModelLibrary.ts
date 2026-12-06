import { BoxGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, Mesh, MeshStandardMaterial, MeshBasicMaterial, Group, Shape, ExtrudeGeometry, CanvasTexture, PlaneGeometry, SRGBColorSpace, type Texture, type BufferGeometry, type Material } from 'three';
import { AssetPool } from '../assets/AssetPool.ts';
/** One asset family shared by live models and (later) catalog previews. */
export class ModelLibrary {
    ghostMaterial(base: Material) {
        const key = 'soul:' + base.uuid, existing = this.materialCache.get(key);
        if (existing)
            return existing;
        const lease = this.materials.acquire(key, () => { const value = base.clone(); value.transparent = true; value.opacity = .38; value.depthWrite = false; return value; });
        this.materialCache.set(key, lease.value);
        this.releases.push(lease.release);
        return lease.value;
    }
    private geometries = new AssetPool<BufferGeometry>();
    private materials = new AssetPool<Material>();
    private releases: (() => void)[] = [];
    private geometryCache = new Map<string, BufferGeometry>();
    private materialCache = new Map<string, Material>();
    private textures = new Set<Texture>();
    private woodMap: Texture | null | undefined;
    private shadowMap: Texture | null | undefined;
    geometry(key: string, create: () => BufferGeometry) {
        let value = this.geometryCache.get(key);
        if (!value) {
            const lease = this.geometries.acquire(key, create);
            value = lease.value;
            this.geometryCache.set(key, value);
            this.releases.push(lease.release);
        }
        return value;
    }
    material(color: string) {
        let value = this.materialCache.get(color);
        if (!value) {
            const wood = new Set(['#795638', '#806143', '#8a6a49', '#8a6c49', '#8b7050', '#8f7150', '#9a8058', '#a08155', '#b09260', '#8b6943', '#8b6943', '#8e714d', '#8a7150']);
            const lease = this.materials.acquire(color, () => new MeshStandardMaterial({ color, roughness: .95, flatShading: true, map: wood.has(color) ? this.woodTexture() : null }));
            value = lease.value;
            this.materialCache.set(color, value);
            this.releases.push(lease.release);
        }
        return value;
    }
    private woodTexture() {
        if (this.woodMap !== undefined)
            return this.woodMap;
        if (typeof document === 'undefined')
            return this.woodMap = null;
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const context = canvas.getContext('2d');
        if (!context)
            return this.woodMap = null;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, 64, 64);
        context.strokeStyle = 'rgba(83,62,33,.12)';
        context.lineWidth = 1;
        for (let row = 4; row < 64; row += 7) {
            context.beginPath();
            context.moveTo(0, row);
            context.bezierCurveTo(15, row - 2, 43, row + 2, 64, row);
            context.stroke();
        }
        const texture = new CanvasTexture(canvas);
        texture.colorSpace = SRGBColorSpace;
        this.textures.add(texture);
        return this.woodMap = texture;
    }
    shadow(parent: Group) {
        if (this.shadowMap === undefined) {
            this.shadowMap = null;
            if (typeof document !== 'undefined') {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 64;
                const context = canvas.getContext('2d');
                if (context) {
                    const gradient = context.createRadialGradient(32, 32, 5, 32, 32, 31);
                    gradient.addColorStop(0, 'rgba(0,0,0,.6)');
                    gradient.addColorStop(1, 'rgba(0,0,0,0)');
                    context.fillStyle = gradient;
                    context.fillRect(0, 0, 64, 64);
                    this.shadowMap = new CanvasTexture(canvas);
                    this.textures.add(this.shadowMap);
                }
            }
        }
        let material = this.materialCache.get('contact-shadow');
        if (!material) {
            const lease = this.materials.acquire('contact-shadow', () => new MeshBasicMaterial({ map: this.shadowMap, transparent: true, opacity: .28, depthWrite: false, color: '#172e23' }));
            material = lease.value;
            this.materialCache.set('contact-shadow', material);
            this.releases.push(lease.release);
        }
        const mesh = new Mesh(this.geometry('contact-plane', () => new PlaneGeometry(1.2, 1.2)), material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = .015;
        parent.add(mesh);
    }
    part(parent: Group, color: string, size: [
        number,
        number,
        number
    ], at: [
        number,
        number,
        number
    ], shape = 'box') {
        const geometry = this.geometry(shape, () => {
            if (shape === 'sphere')
                return new SphereGeometry(1, 10, 7);
            if (shape === 'cone')
                return new ConeGeometry(1, 1, 7);
            if (shape === 'cylinder')
                return new CylinderGeometry(1, 1, 1, 8);
            if (shape === 'box') {
                const s = new Shape();
                s.moveTo(-.45, -.45);
                s.lineTo(.45, -.45);
                s.lineTo(.45, .45);
                s.lineTo(-.45, .45);
                s.closePath();
                const geometry = new ExtrudeGeometry(s, { depth: .9, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 1, steps: 1 });
                geometry.translate(0, 0, -.45);
                return geometry;
            }
            return new BoxGeometry(1, 1, 1);
        });
        const mesh = new Mesh(geometry, this.material(color));
        mesh.scale.set(...size);
        mesh.position.set(...at);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
    }
    create(kind: string, color = '#4d7b70') {
        const g = new Group();
        if (kind === 'town-gate') {
            for (const x of [-.7, .7])
                this.part(g, '#8a7150', [.17, 2, .17], [x, 1, 0]);
            this.part(g, '#9b7d50', [1.65, .17, .22], [0, 1.95, 0]);
            for (const sign of [-1, 1]) {
                const panel = this.part(g, '#547e76', [1, .1, .85], [sign * .42, 2.19, 0]);
                panel.rotation.z = -sign * .35;
            }
        }
        else if (kind === 'wall') {
            const wall = new Mesh(this.geometry('wall-hex', () => new CylinderGeometry(1, 1, 1, 6)), this.material('#dcd2bb'));
            wall.rotation.y = Math.PI / 6;
            wall.scale.y = 1.3;
            wall.position.y = .65;
            g.add(wall);
            g.userData.cutaway = true;
        }
        else if (kind === 'bed') {
            this.part(g, '#8a6a49', [.95, .3, 1.48], [0, .15, 0]);
            this.part(g, '#e6d9b9', [.86, .16, 1.36], [0, .37, 0]);
            this.part(g, '#8aa195', [.88, .1, .92], [0, .49, .18]);
            this.part(g, '#f1e6c9', [.68, .16, .32], [0, .51, -.46]);
        }
        else if (kind === 'shelf') {
            for (const x of [-.48, .48])
                this.part(g, '#806344', [.08, 1.3, .35], [x, .65, 0]);
            for (const y of [.15, .62, 1.12]) {
                this.part(g, '#8f7150', [1.04, .07, .4], [0, y, 0]);
                for (let i = 0; i < 4; i++)
                    this.part(g, i % 2 ? '#748c79' : '#bd9b65', [.12, .25, .24], [-.3 + i * .2, y + .16, 0]);
            }
        }
        else if (kind === 'furniture' || kind === 'workbench' || kind === 'inn-counter') {
            for (const x of [-.42, .42])
                for (const z of [-.28, .28])
                    this.part(g, '#806347', [.08, .57, .08], [x, .28, z]);
            this.part(g, '#a08155', [1.1, .12, .78], [0, .62, 0]);
            if (kind === 'inn-counter') {
                this.part(g, '#7c6349', [.9, .52, .6], [0, .28, 0]);
                this.part(g, '#cbb68b', [.2, .18, .2], [.3, .77, 0], 'cylinder');
            }
        }
        else if (kind === 'chest' || kind === 'cache' || kind === 'supply') {
            this.part(g,'#856342',[.68,.38,.46],[0,.22,0]);
            const hinge=new Group();hinge.name='hinge';hinge.position.set(0,.41,-.23);g.add(hinge);
            this.part(hinge,'#a38654',[.72,.13,.49],[0,.04,.23]);
            for(const x of [-.24,.24])this.part(hinge,'#c4b57b',[.045,.14,.5],[x,.04,.23]);
            this.part(g,'#d7bf78',[.09,.12,.04],[0,.32,.25]);
        }
        else if (kind === 'doorway' || kind === 'doorway-closed') {
            for (const x of [-.45, .45])
                this.part(g, '#8b6943', [.1, 1.4, .13], [x, .7, 0]);
            this.part(g, '#9c7a50', [1.06, .14, .18], [0, 1.36, 0]);
            this.part(g, '#beaa79', [1.08, .06, .46], [0, .04, 0]);
            const hinge=new Group();hinge.name='hinge';hinge.position.set(-.4,0,0);g.add(hinge);
            this.part(hinge,'#9c7850',[.79,1.23,.08],[.4,.65,0]);
            hinge.userData.axis='y';hinge.rotation.y=kind==='doorway'?-1.15:0;
        }
        else if (kind === 'rug' || kind === 'plaza-inlay') {
            this.part(g, kind === 'rug' ? '#a78360' : '#d4c49b', [1.55, .018, 1.35], [0, .013, 0]);
            this.part(g, kind === 'rug' ? '#b9a17c' : '#baac86', [1.37, .02, 1.16], [0, .025, 0]);
        }
        else if (kind === 'battle-marker') {
            for (const sign of [-1, 1]) {
                const blade = this.part(g, '#bb6f56', [.07, .9, .06], [sign * .08, .6, 0]);
                blade.rotation.z = sign * .7;
            }
        }
        else if (kind === 'death-marker') {
            this.part(g, '#d9d8bc', [.25, .55, .16], [0, .3, 0]);
            this.part(g, '#e9deae', [.1, .1, .22], [0, .65, 0], 'sphere');
        }
        else if (kind === 'corpse') {
            this.part(g, '#7b6b4c', [.3, .22, .65], [0, .12, 0]);
            this.part(g, '#c5b08c', [.16, .16, .16], [0, .15, .45], 'sphere');
        }
        else if (kind === 'pile')
            this.part(g, '#a3895f', [.25, .22, .22], [0, .12, 0], 'sphere');
        else if (kind === 'stump') {
            this.part(g, '#806143', [.26, .24, .24], [0, .12, 0], 'cylinder');
            this.part(g, '#c8a776', [.24, .025, .23], [0, .255, 0], 'cylinder');
        }
        else if (kind === 'flowers') {
            for (const [x, z] of [[-.18, .05], [.12, -.1], [.28, .12]]) {
                this.part(g, '#64864b', [.025, .14, .025], [x, .07, z]);
                this.part(g, '#e4c685', [.07, .05, .07], [x, .16, z], 'sphere');
            }
        }
        else if (kind === 'pebble')
            this.part(g, '#c1c1a4', [.14, .08, .12], [0, .05, 0], 'sphere');
        else if (kind === 'mountain' || kind === 'hill') {
            this.part(g, kind === 'mountain' ? '#89988d' : '#98ac7a', [.94, kind === 'mountain' ? 1.6 : .65, .87], [0, kind === 'mountain' ? .75 : .27, 0], 'cone');
            this.part(g, '#bdc5b1', [.4, .36, .4], [0, kind === 'mountain' ? 1.35 : .5, 0], 'cone');
        }
        else if (kind === 'bridge') {
            for (let i = 0; i < 8; i++)
                this.part(g, i % 2 ? '#a1875a' : '#b99c69', [1.1, .09, .2], [0, .08, (i - 3.5) * .23]);
            for (const x of [-.55, .55])
                this.part(g, '#806443', [.06, .1, 1.8], [x, .35, 0]);
        }
        else if (/port|landing/.test(kind)) {
            for (let i = 0; i < 7; i++)
                this.part(g, '#a38a5b', [1.1, .08, .18], [0, .06, (i - 3) * .2]);
            for (const x of [-.5, .5])
                for (const z of [-.6, .6])
                    this.part(g, '#795c40', [.09, .5, .09], [x, .13, z], 'cylinder');
            this.part(g, '#bda270', [.05, 1.4, .05], [.5, .8, -.5]);
            this.part(g, '#a5c2b0', [.45, .3, .035], [.73, 1.3, -.5]);
        }
        else if (/tree|forest|wood/.test(kind)) {
            this.part(g, '#795638', [.13, .65, .13], [0, .32, 0], 'cylinder');
            for (let i = 0; i < 3; i++)
                this.part(g, i % 2 ? '#678659' : '#496f50', [.55 - i * .1, .6, .55 - i * .1], [0, .65 + i * .24, 0], 'cone');
        }
        else if (/wall/.test(kind))
            this.part(g, '#c5bca4', [1.6, 1.2, 1.4], [0, .6, 0]);
        else if (/house|town|city|inn|building|door|village|ruin/.test(kind)) {
            this.part(g, '#e6dbc2', [1.18, .95, 1], [0, .47, 0]);
            this.part(g, '#8e6b48', [1.24, .11, 1.05], [0, .13, 0]);
            for (const x of [-.53, .53])
                this.part(g, '#826344', [.09, 1.05, .09], [x, .5, .5]);
            const leftRoof = this.part(g, '#527c78', [.88, .12, 1.22], [-.36, 1.16, 0]);
            leftRoof.rotation.z = Math.PI / 6;
            const rightRoof = this.part(g, '#426f70', [.88, .12, 1.22], [.36, 1.16, 0]);
            rightRoof.rotation.z = -Math.PI / 6;
            this.part(g, '#638b7c', [.09, .1, 1.3], [0, 1.42, 0]);
            for (const z of [-.54, -.27, 0, .27, .54])
                for (const side of [-1, 1]) {
                    const tile = this.part(g, '#678b80', [.84, .025, .025], [side * .36, 1.235, z]);
                    tile.rotation.z = side < 0 ? Math.PI / 6 : -Math.PI / 6;
                }
            this.part(g, '#765c3d', [.29, .55, .06], [0, .28, .53]);
            for (const x of [-.36, .36])
                this.part(g, '#e9bf70', [.18, .22, .05], [x, .64, .53]);
            this.part(g, '#afa38b', [.17, .34, .19], [.35, 1.3, -.2]).name='chimney';
        }
        else if (/actor|player|monster|service/.test(kind)) {
            for (const x of [-.12, .12])
                this.part(g, '#4d514b', [.16, .27, .19], [x, .135, 0]);
            this.part(g, color, [.4, .43, .25], [0, .47, 0]);
            this.part(g, '#e8c79b', [.24, .24, .23], [0, .85, 0], 'sphere');
            this.part(g, '#624b39', [.26, .13, .24], [0, 1.02, 0], 'sphere');
            for (const x of [-.075, .075])
                this.part(g, '#302f29', [.024, .029, .012], [x, .86, .218], 'sphere');
            for (const x of [-.24, .24])
                this.part(g, '#e8c79b', [.12, .3, .13], [x, .48, 0]);
            if (kind !== 'service' && kind !== 'actor-unarmed')
                this.part(g, '#b3a272', [.08, .65, .06], [.33, .45, .03]);
            if (kind === 'service') {
                this.part(g, '#8a6c49', [.95, .5, .56], [0, .25, .36]);
                this.part(g, '#b09260', [1.04, .08, .64], [0, .54, .36]);
                this.part(g, '#dac58f', [.12, .15, .12], [.33, .66, .36], 'cylinder');
            }
        }
        else if (/rock|stone|ore/.test(kind)) {
            this.part(g, '#929c89', [.42, .3, .37], [0, .18, 0], 'sphere');
            this.part(g, '#b0b5a0', [.2, .18, .23], [.33, .1, .19], 'sphere');
        }
        else if (/ferry|boat/.test(kind)) {
            this.part(g, '#8d6a41', [1.6, .28, 2.1], [0, .1, 0]);
            this.part(g, '#c5a56a', [1.48, .08, 1.88], [0, .3, 0]).name='deck';
            this.part(g, '#806143', [.06, 1.65, .06], [0, 1, 0]);
            this.part(g, '#eee2bc', [.7, .85, .035], [.36, 1.3, 0]);
        }
        else if (/well/.test(kind)) {
            this.part(g, '#aaa68c', [.4, .25, .4], [0, .13, 0], 'cylinder');
            for (const x of [-.35, .35])
                this.part(g, '#8b6943', [.06, .65, .06], [x, .5, 0]);
            this.part(g, '#617c68', [.65, .3, .6], [0, .93, 0], 'cone');
        }
        else {
            this.part(g, /floor|paving/.test(kind) ? '#b5aa8d' : '#9b7950', [.5, .33, .42], [0, .18, 0]);
            this.part(g, '#c5aa68', [.54, .055, .45], [0, .37, 0]);
        }
        if (/tree|forest|wood|stone|rock|house|town|actor|service|monster|furniture|bed|well/.test(kind))
            this.shadow(g);
        return g;
    }
    dispose() {
        for (const release of this.releases)
            release();
        this.releases = [];
        for (const texture of this.textures)
            texture.dispose();
        this.textures.clear();
        this.geometryCache.clear();
        this.materialCache.clear();
        this.geometries.dispose();
        this.materials.dispose();
    }
}
