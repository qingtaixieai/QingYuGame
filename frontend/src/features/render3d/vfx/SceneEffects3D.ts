import {projectileProgress} from '../animation/MotionTimeline';
import { Group, Mesh, MeshBasicMaterial, IcosahedronGeometry, ConeGeometry, RingGeometry, CylinderGeometry, Vector3, DoubleSide, type Camera, type BufferGeometry, type Material } from 'three';
import type {VisualNumber} from '../animation/AnimationEvents';
import { EffectsTimeline, retreatPose } from './EffectsTimeline';
import { hexToGround, type GridLayout } from '../picking/hex';
import type { RenderEffects } from '../contracts/effects';
import { METEOR_FALL_MS, METEOR_END_MS, COMBAT_NUMBER_MS } from '../../battle/vfx/timing';
/** Presentation only. Owns its meshes/materials/DOM; never settles damage or moves actors. */
export class SceneEffects3D {
    readonly root = new Group();
    private timeline = new EffectsTimeline();
    private geometry = { rock: new IcosahedronGeometry(.32, 1), flame: new ConeGeometry(.26, 1.5, 7), ring: new RingGeometry(.42, .49, 24), hex: new CylinderGeometry(.98, .98, .035, 6), flash: new IcosahedronGeometry(.55, 1) };
    private materials = new Set<Material>();
    private meteorNodes = new Map<string, Group>();
    private numberNodes = new Map<string, HTMLElement>();
    private shotNodes = new Map<string,Group>();
    private flashNodes = new Map<string, Mesh>();
    private retreat = new Group();
    private ringKey = '';
    private ringAt = 0;
    private feedValue: RenderEffects = {};
    private pulseAt = 0;
    private pulseId = '';
    private pulse: Mesh;
    private media = window.matchMedia('(prefers-reduced-motion: reduce)');
    private get reduced(){return this.media.matches;}
    constructor(private labels: HTMLElement,private onImpact?:(event:VisualNumber,now:number)=>void) {
        this.root.add(this.retreat);
        this.pulse = new Mesh(this.geometry.ring, this.material('#f2dca0', 0));
        this.pulse.rotation.x = -Math.PI / 2;
        this.root.add(this.pulse);
    }
    private material(color: string, opacity = 1) { const m = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide }); this.materials.add(m); return m; }
    feed(value: RenderEffects, now: number) {
        this.feedValue = value;
        this.timeline.feed(value, now);
        const key = JSON.stringify([value.entryPulse?.id, !!value.ringClosing, value.exitRing]);
        if (key !== this.ringKey) {
            this.ringKey = key;
            this.ringAt = now;
            this.retreat.clear();
            for (const [i, cell] of (value.exitRing ?? []).entries()) {
                const tile = new Mesh(this.geometry.hex, this.material(i % 2 ? '#c8c9c1' : '#fff9df', .25));
                tile.userData.cell = cell;
                this.retreat.add(tile);
            }
            // Ring materials are private to this phase; release obsolete ones immediately.
            for (const m of [...this.materials])
                if (m.userData.retreat) {
                    m.dispose();
                    this.materials.delete(m);
                }
            for (const child of this.retreat.children)
                (child as Mesh<BufferGeometry, MeshBasicMaterial>).material.userData.retreat = true;
        }
        if (value.entryPulse?.id !== this.pulseId) {
            this.pulseId = value.entryPulse?.id ?? '';
            this.pulseAt = now;
        }
    }
    impactAt(id:string){return this.timeline.impactAt(id);}
    actions(now:number){return this.timeline.actions(now);}
    tick(now: number, layout: GridLayout, camera: Camera, width: number, height: number, actor: (id: string) => Group | undefined) {
        const state = this.timeline.sample(now, this.reduced), active = new Set(state.meteors.map(e => e.id));
        this.root.userData.phase = state.meteors.some(e => e.fall < 1) ? 'falling' : state.meteors.length ? 'impact' : 'idle';
        for (const [id, node] of this.meteorNodes)
            if (!active.has(id)) {
                this.releaseNode(node);
                this.meteorNodes.delete(id);
            }
        for (const event of state.meteors) {
            let node = this.meteorNodes.get(event.id);
            if (!node) {
                node = new Group();
                const rock = new Mesh(this.geometry.rock, this.material('#8c5134')), flame = new Mesh(this.geometry.flame, this.material('#f5aa43', .8)), impact = new Mesh(this.geometry.ring, this.material('#ffd575', .8));
                flame.position.y = .7;
                impact.rotation.x = -Math.PI / 2;
                node.add(rock, flame, impact);
                this.root.add(node);
                this.meteorNodes.set(event.id, node);
            }
            const p = hexToGround(event.cell, layout), fall = event.fall;
            // Start beyond the top of the current orthographic view, not at a fixed world height.
            const ortho = camera as Camera & {
                top?: number;
                bottom?: number;
                zoom?: number;
            };
            const lift = Math.max(18, ((ortho.top ?? 12) - (ortho.bottom ?? -12)) / (ortho.zoom ?? 1) * 1.5);
            node.position.set(p.x, .08 + lift * (1 - fall * fall), p.z);
            node.children[0].rotation.set(event.age * .004, event.age * .003, 0);
            node.children[0].visible = fall < 1;
            node.children[1].visible = fall < 1;
            const impact = node.children[2] as Mesh<BufferGeometry, MeshBasicMaterial>;
            impact.visible = fall === 1;
            impact.scale.setScalar(1 + Math.max(0, event.age - METEOR_FALL_MS) / 360);
            impact.material.opacity = Math.max(0, 1 - (event.age - METEOR_FALL_MS) / (METEOR_END_MS - METEOR_FALL_MS));
        }
        const shots=this.reduced?[]:this.actions(now).filter(m=>m.kind==='shot'&&m.cell&&m.age>=35&&m.age<=m.hitAt-m.at);
        const activeShots=new Set(shots.map(m=>m.id));
        for(const [id,node] of this.shotNodes)if(!activeShots.has(id)){this.releaseNode(node);this.shotNodes.delete(id);}
        for(const shot of shots){
            let node=this.shotNodes.get(shot.id);const source=actor(shot.actorId);if(!source)continue;
            if(!node&&this.shotNodes.size<32){
                node=new Group();const shaft=new Mesh(this.geometry.flame,this.material('#bda57a'));shaft.scale.set(.08,.3,.08);
                const tip=new Mesh(this.geometry.rock,this.material('#c4cbc1'));tip.scale.set(.1,.2,.1);tip.position.y=.22;node.add(shaft,tip);this.root.add(node);this.shotNodes.set(shot.id,node);
                node.userData.origin=source.getWorldPosition(new Vector3()).add(new Vector3(0,.85,0));
            }
            if(!node)continue;
            const end=hexToGround(shot.cell!,layout),target=new Vector3(end.x,.65,end.z),start=node.userData.origin as Vector3;
            node.position.copy(start).lerp(target,projectileProgress(shot));
            node.quaternion.setFromUnitVectors(new Vector3(0,1,0),target.sub(start).normalize());
        }
        const numbers = new Set(state.numbers.map(e => e.id));
        for (const [id, node] of this.numberNodes)
            if (!numbers.has(id)) {
                node.remove();
                this.numberNodes.delete(id);
            }
        for (const event of state.numbers) {
            let node = this.numberNodes.get(event.id);
            if (!node) {
                node = document.createElement('span');
                node.className = 'render3d-combat-number';
                this.onImpact?.(event,now);
                node.dataset.event = event.id;
                node.textContent = event.heal ? '+' + event.amount : event.amount === 0 ? '格挡' : '−' + event.amount;
                node.style.color = event.heal ? '#a6e6a4' : '#fff0d1';
                this.labels.append(node);
                this.numberNodes.set(event.id, node);
            }
            const p = hexToGround(event.cell, layout), v = new Vector3(p.x, 1.35, p.z).project(camera);
            node.hidden = Math.abs(v.z) > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
            node.style.transform = `translate(${(v.x + 1) * width / 2}px,${(1 - v.y) * height / 2 - event.age / 38}px) translate(-50%,-100%)`;
            node.style.opacity = String(Math.min(1, (COMBAT_NUMBER_MS - event.age) / 350));
        }
        const flashes = new Set(state.flashes.map(e => e.id));
        for (const [id, node] of this.flashNodes)
            if (!flashes.has(id)) {
                this.releaseNode(node);
                this.flashNodes.delete(id);
            }
        for (const flash of state.flashes) {
            const target = actor(flash.id);
            if (!target)
                continue;
            let node = this.flashNodes.get(flash.id);
            if (!node) {
                node = new Mesh(this.geometry.flash, this.material('#ed5043', .5));
                node.scale.set(.8, 1.2, .65);
                this.root.add(node);
                this.flashNodes.set(flash.id, node);
            }
            node.position.copy(target.position).add(new Vector3(0, .6, 0));
            (node.material as MeshBasicMaterial).opacity = flash.opacity;
        }
        for (const [i, node] of this.retreat.children.entries()) {
            const cell = node.userData.cell, pose = retreatPose(now - this.ringAt, i, !!this.feedValue.ringClosing, this.reduced), p = hexToGround(cell.hex, layout);
            node.position.set(p.x, pose.y + .015, p.z);
            node.rotation.y = layout === 'local' ? Math.PI / 6 : 0;
            (node as Mesh<BufferGeometry, MeshBasicMaterial>).material.opacity = pose.opacity;
        }
        const pulse = this.feedValue.entryPulse, age = now - this.pulseAt;
        this.pulse.visible = !!pulse && age < 600 && !this.reduced;
        if (pulse) {
            const p = hexToGround(pulse.cell, layout);
            this.pulse.position.set(p.x, .12, p.z);
            this.pulse.scale.setScalar(1 + age / 120);
            (this.pulse.material as MeshBasicMaterial).opacity = Math.max(0, .8 * (1 - age / 600));
        }
    }
    private releaseNode(node: Group | Mesh) {
        node.removeFromParent();
        node.traverse(child => {
            if (child instanceof Mesh) {
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                for (const m of materials) {
                    m.dispose();
                    this.materials.delete(m);
                }
            }
        });
    }
    dispose() {
        for (const node of this.numberNodes.values())
            node.remove();
        this.numberNodes.clear();
        for (const g of Object.values(this.geometry))
            g.dispose();
        for (const m of this.materials)
            m.dispose();
        this.materials.clear();
        this.root.clear();
        this.root.removeFromParent();
    }
}
