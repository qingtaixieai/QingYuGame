import {EnvironmentAnimator} from '../animation/EnvironmentAnimator';
import {boatPose,aboardPoint} from '../animation/EnvironmentMotion';
import {AmbientEffects} from '../vfx/AmbientEffects';
import {RetiringActors} from '../animation/RetiringActors';
import {ActorAuras} from '../vfx/ActorAuras';
import {PropAnimator} from '../animation/PropAnimator';
import {actorPoint} from '../animation/actorPoint';
import {ActorAnimator} from '../animation/ActorAnimator';
import { cameraBounds } from '../camera/projection';
import { animatedPropIds, gatherProp } from '../contracts/animatedProps';
import { terrainColor } from '../assets/terrainPalette';
import { Scene, Color, WebGLRenderer, OrthographicCamera, HemisphereLight, DirectionalLight, Group, InstancedMesh, CylinderGeometry, Matrix4, Mesh, MeshBasicMaterial, Vector3, Line, BufferGeometry, LineBasicMaterial, ACESFilmicToneMapping, Ray, Box3, type Material,Frustum,Sphere } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MOUSE, TOUCH } from 'three';
import { ModelLibrary } from '../models/ModelLibrary';
import { hexToGround, groundToHex, pickGround, screenPoint } from '../picking/hex';
import { PointerIntent } from '../picking/PointerIntent';
import { cameraMemory } from '../camera/CameraMemory';
import { advanceRenderClock } from '../../../ferryMotion';
import { ferryGroundPoint } from '../actors/ferry';
import { Annotations } from '../overlays/Annotations';
import { ActorMotion } from '../actors/ActorMotion';
import { propRevision } from '../contracts/propRevision';
import { createSceneModel } from '../models/SceneModels';
import { groundDetail } from '../scenes/GroundDetail';
import { InteractionPins } from '../overlays/InteractionPins';
import { captionLayout, type CaptionAnchor } from '../overlays/captionLayout';
import { actorModel, actorAppearance } from '../models/ActorModel';
import { SceneEffects3D } from '../vfx/SceneEffects3D';
import type { RenderFrame } from '../contracts/frame';
type Hex = {
    q: number;
    r: number;
};
export type View3D = {
    center: {
        x: number;
        y: number;
    };
    zoom: number;
    span: number;
};
/** Owns exactly one GL context, controls, observer and animation loop. */
export class Renderer3D {
    readonly renderer: WebGLRenderer;
    readonly scene = new Scene();
    readonly camera = new OrthographicCamera(-12, 12, 8, -8, .1, 500);
    readonly controls: OrbitControls;
    readonly library = new ModelLibrary();
    private environment=new EnvironmentAnimator();
    private ambient=new AmbientEffects();
    private visibleVolume=new Frustum();
    private viewMatrix=new Matrix4();
    private actorSphere=new Sphere(new Vector3(),1.6);
    private boatYaw=0;
    private lastDiagnostics=0;
    private diagnostics=new URLSearchParams(window.location.search).has('renderDiagnostics');
    private ground = new Group();
    private props = new Group();
    private actors = new Group();
    private marks = new Group();
    private frame: RenderFrame | null = null;
    private terrainKey: unknown;
    private propKey = '';
    private actorAppearances = new Map<string, string>();
    private retiring=new RetiringActors();
    private auras=new ActorAuras();
    private effects: SceneEffects3D;
    private raf = 0;
    private dead = false;
    private suspended = false;
    private observer: ResizeObserver;
    private pointerIntent = new PointerIntent();
    private labels = new Map<string, HTMLElement>();
    private disposables: {
        dispose: () => void;
    }[] = [];
    private viewKey = '';
    private cameraScene = '';
    private boat = new Group();
    private actorModels = new Map<string, Group>();
    private renderClock = Date.now();
    private previousTime = 0;
    private nextReadyAt = Infinity;
    private placeLabels = new Map<string, HTMLElement>();
    private annotations: Annotations;
    private canHover: ((h: Hex) => boolean) | undefined;
    private pins: InteractionPins;
    private captionSizes = new WeakMap<HTMLElement, {
        width: number;
        height: number;
    }>();
    private actorMotion = new ActorMotion();
    private propAnimator=new PropAnimator();
    private actorAnimator = new ActorAnimator();
    private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    private onSelect: (h: Hex, componentId?: string) => void;
    private onHover: (h: Hex | null) => void;
    private hover: Mesh;
    private selected: Mesh;
    constructor(private host: HTMLElement, private labelLayer: HTMLElement, onSelect: (h: Hex, componentId?: string) => void, onHover: (h: Hex | null) => void, private onZoom?: (zoom: number) => void) {
        this.onSelect = onSelect;
        this.onHover = onHover;
        this.annotations = new Annotations(labelLayer);
        this.effects = new SceneEffects3D(labelLayer,(event,now)=>{if(event.targetId)this.actorAnimator.react(event.targetId,event.heal?'heal':event.guard?'guard':'hurt',now);});
        this.scene.add(this.effects.root,this.auras.root);
        this.pins = new InteractionPins(labelLayer, pin => this.onSelect(pin.cell, pin.id));
        this.renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        this.renderer.toneMapping = ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = .9;
        this.renderer.setClearColor('#a8c5b0');
        host.prepend(this.renderer.domElement);
        this.scene.background = new Color('#a8c5b0');
        this.scene.add(new HemisphereLight('#fff5dc', '#779180', 1.8));
        const sun = new DirectionalLight('#fff1d4', 1.5);
        sun.position.set(-10, 20, 12);
        this.scene.add(sun);
        this.scene.add(this.ground, this.props, this.actors, this.marks);
        this.boat.add(this.library.create('boat'));
        this.environment.decorate(this.boat,'boat');
        this.boat.visible = false;
        this.scene.add(this.boat,this.ambient.root);
        this.camera.position.set(12, 20, 20);
        this.camera.lookAt(0, 0, 0);
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
        this.controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_ROTATE };
        this.controls.minPolarAngle = .45;
        this.controls.maxPolarAngle = 1.05;
        this.controls.minZoom = .35;
        this.controls.maxZoom = 6;
        this.controls.enableDamping = true;
        this.controls.dampingFactor = .12;
        this.controls.addEventListener('change', this.changed);
        const outlineGeometry = new CylinderGeometry(.97, .97, .025, 6);
        this.disposables.push(outlineGeometry);
        this.hover = new Mesh(outlineGeometry, new MeshBasicMaterial({ color: '#fff5b8', transparent: true, opacity: .4, depthWrite: false }));
        this.selected = new Mesh(outlineGeometry, new MeshBasicMaterial({ color: '#f5db78', transparent: true, opacity: .45, depthWrite: false }));
        this.disposables.push(this.hover.material as MeshBasicMaterial, this.selected.material as MeshBasicMaterial);
        this.hover.visible = false;
        this.selected.visible = false;
        this.scene.add(this.hover, this.selected);
        const canvas = this.renderer.domElement;
        canvas.style.touchAction = 'none';
        canvas.setAttribute('aria-label', '3D地图画布');
        canvas.addEventListener('pointerdown', this.down);
        canvas.addEventListener('pointerup', this.up);
        canvas.addEventListener('pointermove', this.move);
        canvas.addEventListener('pointercancel', this.cancel);
        canvas.addEventListener('pointerleave', this.leave);
        canvas.addEventListener('webglcontextlost', this.contextLost);
        canvas.addEventListener('webglcontextrestored', this.contextRestored);
        document.addEventListener('visibilitychange', this.visibility);
        this.observer = new ResizeObserver(this.resize);
        this.observer.observe(host);
        this.resize();
        this.tick();
    }
    private contextLost = (e: Event) => { e.preventDefault(); this.suspended = true; this.host.dataset.context = 'lost'; };
    private changed = () => {
        this.updateProjection();
        this.onZoom?.(Math.round(this.camera.zoom * 100));
        if (import.meta.env.DEV)
            this.host.dataset.cameraPose = JSON.stringify({ target: this.controls.target.toArray(), position: this.camera.position.toArray(), zoom: this.camera.zoom });
    };
    private contextRestored = () => { this.suspended = false; delete this.host.dataset.context; };
    private visibility = () => {
        this.suspended = document.hidden;
        if (!document.hidden) {
            this.renderClock = Date.now() + (this.frame?.clockOffset ?? 0);
            this.previousTime = performance.now();
        }
    };
    private resize = () => {
        const w = this.host.clientWidth, h = this.host.clientHeight;
        if (!w || !h)
            return;
        this.updateProjection();
        this.renderer.setSize(w, h, false);
        this.captionSizes = new WeakMap();
    };
    private updateProjection() {
        Object.assign(this.camera, cameraBounds(this.host.clientWidth, this.host.clientHeight, this.frame?.layout === 'local', this.camera.zoom));
        this.camera.updateProjectionMatrix();
    }
    setView(view: View3D) {
        const signature = JSON.stringify([this.frame?.id, this.frame?.layout, view]);
        if (signature === this.viewKey)
            return;
        this.viewKey = signature;
        const scale = this.frame?.layout === 'world' ? 25 : 36;
        const target = new Vector3(view.center.x / scale, 0, view.center.y / scale), delta = target.clone().sub(this.controls.target);
        this.camera.position.add(delta);
        this.controls.target.copy(target);
        this.camera.zoom = Math.max(.35, Math.min(6, 24 * scale * view.zoom / view.span));
        if (this.frame?.cells.length && this.cameraScene !== this.frame.id) {
            this.cameraScene = this.frame.id;
            const remembered = cameraMemory.get(this.cameraScene);
            if (remembered) {
                this.camera.position.fromArray(remembered.position);
                this.controls.target.fromArray(remembered.target);
                this.camera.zoom = remembered.zoom;
            }
        }
        this.updateProjection();
        this.controls.update();
        this.changed();
    }
    zoom(factor: number) { this.camera.zoom = Math.max(.35, Math.min(6, this.camera.zoom * factor)); this.updateProjection(); this.changed(); }
    focusCell() { return this.frame ? groundToHex({ x: this.controls.target.x, z: this.controls.target.z }, this.frame.layout) : { q: 0, r: 0 }; }
    setCanHover(predicate: ((h: Hex) => boolean) | undefined) { this.canHover = predicate; }
    locate(h: Hex) {
        if (!this.frame)
            return;
        const p = hexToGround(h, this.frame.layout), target = new Vector3(p.x, 0, p.z);
        this.camera.position.add(target.clone().sub(this.controls.target));
        this.controls.target.copy(target);
        this.controls.update();
    }
    fit() {
        if (!this.frame?.cells.length)
            return;
        const points = this.frame.cells.map(h => hexToGround(h, this.frame!.layout));
        const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x)), minZ = Math.min(...points.map(p => p.z)), maxZ = Math.max(...points.map(p => p.z));
        const target = new Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
        this.camera.position.add(target.clone().sub(this.controls.target));
        this.controls.target.copy(target);
        const aspect = Math.max(.1, this.host.clientWidth / Math.max(1, this.host.clientHeight));
        this.camera.zoom = Math.max(.35, Math.min(4, Math.min(24 * aspect / (maxX - minX + 6), 17 / (maxZ - minZ + 6))));
        this.updateProjection();
        this.controls.update();
    }
    private hit = (event: PointerEvent) => {
        if (!this.frame)
            return null;
        const p = pickGround(this.camera, screenPoint({ x: event.clientX, y: event.clientY }, this.renderer.domElement.getBoundingClientRect()));
        if (!p)
            return null;
        const h = groundToHex(p, this.frame.layout);
        return this.frame.cells.some(c => c.q === h.q && c.r === h.r) || this.frame.effects?.exitRing?.some(c => c.hex.q === h.q && c.hex.r === h.r) ? h : null;
    };
    private down = (e: PointerEvent) => this.pointerIntent.down(e);
    private up = (e: PointerEvent) => {
        if (!this.pointerIntent.up(e))
            return;
        const h = this.hit(e);
        if (h)
            this.onSelect(h);
    };
    private cancel = (e: PointerEvent) => this.pointerIntent.cancel(e);
    private leave = () => { this.hover.visible = false; this.onHover(null); };
    private move = (e: PointerEvent) => {
        this.pointerIntent.move(e);
        if (this.pointerIntent.active)
            return;
        const h = this.hit(e);
        this.hover.visible = !!h && (!this.canHover || this.canHover(h));
        if (h && this.frame) {
            const p = hexToGround(h, this.frame.layout);
            this.hover.position.set(p.x, .08, p.z);
        }
        this.onHover(h);
    };
    private clear(group: Group) {
        group.traverse(child => {
            if (child instanceof InstancedMesh)
                child.dispose();
            else if (child instanceof Line)
                child.geometry.dispose();
        });
        group.clear();
    }
    update(frame: RenderFrame) {
        if (this.frame?.id !== frame.id) {
            this.saveCamera();
            this.viewKey = '';
            this.cameraScene = '';
        }
        const changedLayout = this.frame?.layout !== frame.layout;
        this.frame = frame;
        const gestureActions=(frame.annotations??[]).flatMap(a=>a.kind==='emote'&&a.actorId&&a.startedAt?[{id:a.id,actorId:a.actorId,kind:'gesture' as const,happenedAt:a.startedAt}]:[]);
        this.effects.feed({...frame.effects,actions:[...(frame.effects?.actions??[]),...gestureActions],clock:frame.clock??Date.now()+(frame.clockOffset??0)}, performance.now());
        this.auras.sync(frame.actors);
        this.host.dataset.retreatRing = frame.effects?.exitRing?.length ? (frame.effects.ringClosing ? 'sinking' : 'open') : '';
        if (changedLayout)
            this.resize();
        const rotate = frame.layout === 'local' ? Math.PI / 6 : 0;
        this.hover.rotation.y = rotate;
        this.selected.rotation.y = rotate;
        this.annotations.sync(frame.annotations ?? []);
        this.pins.sync((frame.interactions ?? []).filter(pin => frame.selected?.q === pin.cell.q && frame.selected.r === pin.cell.r), frame.activeComponent);
        this.host.dataset.cellCount = String(frame.cells.length);
        if (this.terrainKey !== frame.cells) {
            this.terrainKey = frame.cells;
            this.clear(this.ground);
            const buckets = new Map<string, {
                color: string;
                cells: typeof frame.cells[number][];
            }>();
            for (const cell of frame.cells) {
                if (frame.effects?.exitRing?.some(c => c.hex.q === cell.q && c.hex.r === cell.r))
                    continue;
                const color = terrainColor(cell.terrain, cell.road), chunk = `${color}:${Math.floor(cell.q / 8)},${Math.floor(cell.r / 8)}`;
                const bucket = buckets.get(chunk) ?? { color, cells: [] };
                bucket.cells.push(cell);
                buckets.set(chunk, bucket);
            }
            const geometry = this.library.geometry('hex', () => new CylinderGeometry(1, 1, .14, 6));
            for (const { color, cells } of buckets.values()) {
                const batch = new InstancedMesh(geometry, /water|sea|river|ocean/.test(cells[0]?.terrain??'')?this.environment.material(this.library.material(color),'water'):this.library.material(color), cells.length), matrix = new Matrix4();
                for (let i = 0; i < cells.length; i++) {
                    const p = hexToGround(cells[i], frame.layout);
                    matrix.makeRotationY(rotate);
                    matrix.setPosition(p.x, -.08, p.z);
                    batch.setMatrixAt(i, matrix);
                }
                batch.instanceMatrix.needsUpdate = true;
                batch.computeBoundingSphere();
                this.ground.add(batch);
            }
            const detail = groundDetail(frame, this.lineMaterial('#a78b63'));
            if (detail)
                this.ground.add(detail);
        }
        const props = frame.props.map(p => p.readyAt ? { ...p, depleted: p.readyAt > this.renderClock } : p);
        this.nextReadyAt = Infinity;
        for (const prop of props)
            if (prop.readyAt && prop.readyAt > this.renderClock)
                this.nextReadyAt = Math.min(this.nextReadyAt, prop.readyAt);
        const animated = animatedPropIds(props, frame.annotations ?? [], this.renderClock);
        const propKey = propRevision(frame.id, props, frame.blockedEdges) + JSON.stringify([...animated].sort());
        if (propKey !== this.propKey) {
            this.propKey = propKey;
            this.clear(this.props);
            for (const label of this.placeLabels.values())
                label.remove();
            this.placeLabels.clear();
            const chimneys: {x:number;y:number;z:number}[]=[];
            for (const prop of props) {
                if (prop.depleted && !/wood|tree|forest/.test(prop.kind))
                    continue;
                const model = prop.depleted ? this.library.create('stump') : createSceneModel(this.library, prop);
                const p = hexToGround(prop.cell, frame.layout);
                model.position.set(p.x + (prop.offset?.x ?? 0), 0, p.z + (prop.offset?.z ?? 0));
                this.environment.decorate(model,prop.kind);
                const chimney=model.getObjectByName('chimney');
                if(chimney){const point=chimney.getWorldPosition(new Vector3());chimneys.push({x:point.x,y:point.y+.2,z:point.z});}
                model.userData.kind = prop.kind;
                model.userData.id = prop.id;
                model.userData.cell = prop.cell;
                this.propAnimator.sync(prop.id,model,!!prop.open,performance.now());
                model.userData.dynamic = !!model.getObjectByName('hinge') || animated.has(prop.id) || !!prop.interactive && !gatherProp(prop.kind);
                this.props.add(model);
                if ((frame.level === 1 || prop.kind.startsWith('doorway') || prop.kind === 'town-gate') && prop.label) {
                    const label = document.createElement('div');
                    label.className = 'render3d-caption render3d-place';
                    label.textContent = prop.label;
                    this.labelLayer.append(label);
                    this.placeLabels.set(prop.id, label);
                }
            }
            for (const edge of frame.blockedEdges ?? []) {
                const a = hexToGround(edge.from, frame.layout), b = hexToGround(edge.to, frame.layout), g = new Group();
                this.library.part(g, '#b5b099', [1, .65, .12], [0, .325, 0]);
                g.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
                g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x) + Math.PI / 2;
                this.props.add(g);
            }
            this.ambient.sync(chimneys);
            this.instanceProps();
            this.propAnimator.removeMissing(new Set(props.map(p=>p.id)));
        }
        const now = performance.now();
        this.actorMotion.sync(frame.actors.map(a => ({ id: a.id, ...actorPoint(a, frame.layout, frame.props) })), now);
        this.retiring.sync(frame.id,frame.actors,now,frame.effects?.numbers??[],id=>this.effects.impactAt(id));
        const live = new Set([...frame.actors.filter(a => a.life !== 'dead').map(a => a.id),...this.retiring.sample(now).map(s=>s.actor.id)]);
        for (const [id, model] of this.actorModels)
            if (!live.has(id)) {
                model.removeFromParent();
                this.actorModels.delete(id);
                this.actorAppearances.delete(id);
                this.actorAnimator.remove(id);
                this.labels.get(id)?.remove();
                this.labels.delete(id);
            }
        for (const actor of frame.actors) {
            if (actor.life === 'dead')
                continue;
            const appearance = actorAppearance(actor, frame.level, !!frame.battle);
            if (this.actorAppearances.get(actor.id) !== appearance) {
                this.actorModels.get(actor.id)?.removeFromParent();
                const model = actorModel(this.library, actor, frame.level, !!frame.battle), p = actorPoint(actor, frame.layout, frame.props);
                model.position.set(p.x, 0, p.z);
                model.userData.life = actor.life;
                this.actors.add(model);
                this.actorModels.set(actor.id, model);
                this.actorAppearances.set(actor.id, appearance);
            }
            this.actorAnimator.sync(actor, this.actorModels.get(actor.id)!, actorPoint(actor,frame.layout,frame.props), now);
            let label = this.labels.get(actor.id);
            if (!label) {
                label = document.createElement('div');
                label.className = 'render3d-caption';
                label.append(document.createElement('span'));
                const bar = document.createElement('i');
                bar.append(document.createElement('b'));
                label.append(bar);
                this.labelLayer.append(label);
                this.labels.set(actor.id, label);
            }
            if (label.firstChild?.textContent !== actor.name) {
                label.firstChild!.textContent = actor.name;
                this.captionSizes.delete(label);
            }
            label.title = actor.name;
            const fill = label.querySelector('b')!;
            fill.style.width = `${Math.max(0, Math.min(100, 100 * actor.hp / Math.max(1, actor.maxHp)))}%`;
            fill.style.background = actor.relation === 'hostile' ? '#cc5a50' : actor.relation === 'neutral' ? '#c7ad50' : '#68a474';
        }
        this.selected.visible = !!frame.selected;
        if (frame.selected) {
            const p = hexToGround(frame.selected, frame.layout);
            this.selected.position.set(p.x, .055, p.z);
        }
        this.clear(this.marks);
        for (const [cells, color] of [[frame.route ?? [], '#74b9cb'], [frame.ranges ?? [], '#f0e7b4'], [frame.danger ?? [], '#dc7060']] as const) {
            for (const h of cells) {
                const p = hexToGround(h, frame.layout), points = Array.from({ length: 7 }, (_, i) => { const a = i * Math.PI / 3 + (frame.layout === 'world' ? Math.PI / 6 : 0); return new Vector3(p.x + .91 * Math.cos(a), .045, p.z + .91 * Math.sin(a)); });
                const line = new Line(new BufferGeometry().setFromPoints(points), this.lineMaterial(color));
                this.marks.add(line);
            }
        }
    }
    private instanceProps() {
        const batches = new Map<string, {
            geometry: BufferGeometry;
            material: Material;
            matrices: Matrix4[];
        }>();
        this.props.updateMatrixWorld(true);
        const roots = [...this.props.children], keep = roots.filter(node => node.userData.dynamic || node.userData.kind === 'wall' || node.userData.kind === 'building-cluster');
        for (const root of roots) {
            if (keep.includes(root))
                continue;
            root.traverse(node => {
                if (!(node instanceof Mesh))
                    return;
                const material = node.material as Material, key = `${node.geometry.uuid}:${material.uuid}:${Math.floor(node.matrixWorld.elements[12] / 12)},${Math.floor(node.matrixWorld.elements[14] / 12)}`;
                const batch: {
                    geometry: BufferGeometry;
                    material: Material;
                    matrices: Matrix4[];
                } = batches.get(key) ?? { geometry: node.geometry, material, matrices: [] };
                batch.matrices.push(node.matrixWorld.clone());
                batches.set(key, batch);
            });
        }
        this.props.clear();
        if(keep.length)this.props.add(...keep);
        for (const value of batches.values()) {
            const batch = new InstancedMesh(value.geometry, value.material, value.matrices.length);
            value.matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
            batch.instanceMatrix.needsUpdate = true;
            batch.computeBoundingSphere();
            this.props.add(batch);
        }
    }
    private lines = new Map<string, LineBasicMaterial>();
    private lineMaterial(color: string) {
        let value = this.lines.get(color);
        if (!value) {
            value = new LineBasicMaterial({ color, transparent: true, opacity: .8 });
            this.lines.set(color, value);
        }
        return value;
    }
    private tick = () => {
        if (this.dead)
            return;
        this.raf = requestAnimationFrame(this.tick);
        const now = performance.now(), elapsed = this.previousTime ? now - this.previousTime : 16;
        this.previousTime = now;
        if (this.suspended || !this.host.offsetWidth || !this.host.offsetHeight || this.host.closest('[hidden]'))
            return;
        this.controls.update();
        this.camera.updateMatrixWorld();
        this.visibleVolume.setFromProjectionMatrix(this.viewMatrix.multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
        this.environment.tick(now,this.reducedMotion.matches);
        this.ambient.tick(now,this.reducedMotion.matches,this.visibleVolume);
        this.renderClock = advanceRenderClock(this.renderClock, elapsed, Date.now() + (this.frame?.clockOffset ?? 0));
        if (this.frame && this.renderClock >= this.nextReadyAt)
            this.update(this.frame);
        const motions=this.effects.actions(now);
        const retired=this.retiring.sample(now),active=new Set(this.frame?.actors.map(a=>a.id));
        for(const {actor} of retired){const model=this.actorModels.get(actor.id);if(model)this.actorAnimator.sync(actor,model,actorPoint(actor,this.frame?.layout??'local',this.frame?.props??[]),now);}
        for(const [id,model] of this.actorModels)if(!active.has(id)&&!retired.some(s=>s.actor.id===id)){model.removeFromParent();this.actorModels.delete(id);this.actorAppearances.delete(id);this.actorAnimator.remove(id);this.labels.get(id)?.remove();this.labels.delete(id);}

        const ferry = this.frame?.ferry;
        for (const [id, model] of this.actorModels) {
            const p = this.actorMotion.sample(id, now);
            if (p)
                model.position.set(p.x, 0, p.z);
            model.rotation.set(0,0,0);
            this.actorSphere.center.copy(model.position).y+=.7;
            model.visible=this.visibleVolume.intersectsSphere(this.actorSphere);
            if(model.visible)this.actorAnimator.sample(id, now, this.reducedMotion.matches,motions);
        }
        this.boat.visible = !!ferry?.built;
        if (ferry?.built) {
            const p = ferryGroundPoint(ferry, this.renderClock);
            const ahead=ferryGroundPoint(ferry,this.renderClock+100),dx=ahead.x-p.x,dz=ahead.z-p.z;
            if(Math.hypot(dx,dz)>.00001){const desired=Math.atan2(dx,dz);this.boatYaw+=Math.atan2(Math.sin(desired-this.boatYaw),Math.cos(desired-this.boatYaw))*Math.min(1,elapsed/200);}
            const traveling=ferry.phase==='outbound'||ferry.phase==='inbound',pose=boatPose(now,traveling,this.reducedMotion.matches,this.boatYaw);
            this.boat.position.set(p.x,pose.y,p.z);this.boat.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');
            this.ambient.boat(p,pose.yaw,now,traveling,this.reducedMotion.matches);
            this.host.dataset.ferryPosition = `${p.x.toFixed(4)},${p.z.toFixed(4)}`;
            for (const [index, id] of ferry.passengerIds.entries()){
                const model=this.actorModels.get(id);if(!model)continue;
                const deck=aboardPoint(p,pose,index);model.position.set(deck.x,deck.y,deck.z);model.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');model.visible=true;
            }
        }
        else{
            this.ambient.boat({x:0,z:0},0,now,false,true);
            delete this.host.dataset.ferryPosition;
        }
        this.propAnimator.sample(now,this.reducedMotion.matches);
        this.cutaway(Math.min(1, elapsed / 140));
        for (const prop of this.props.children) {
            if (!prop.userData.dynamic || !/wood|tree|forest|stone|rock|ore/.test(prop.userData.kind ?? ''))
                continue;
            const progress = this.frame?.annotations?.find(a => a.kind === 'progress' && (!a.targetId||a.targetId===prop.userData.id) && a.cell.q === prop.userData.cell?.q && a.cell.r === prop.userData.cell?.r && a.dueAt != null && a.dueAt > this.renderClock);
            prop.rotation.z = progress && !this.reducedMotion.matches ? Math.sin(now * .035) * .035 : 0;
        }
        this.auras.tick(now,this.reducedMotion.matches,id=>this.actorModels.get(id));
        this.effects.tick(now, this.frame?.layout ?? 'local', this.camera, this.host.clientWidth, this.host.clientHeight, id => this.actorModels.get(id));
        if (import.meta.env.DEV && this.host.dataset.vfxPhase !== this.effects.root.userData.phase)
            this.host.dataset.vfxPhase = this.effects.root.userData.phase;
        this.renderer.render(this.scene, this.camera);
        if(this.diagnostics&&now-this.lastDiagnostics>500){this.lastDiagnostics=now;this.host.dataset.renderStats=JSON.stringify({calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,programs:this.renderer.info.programs?.length,actors:this.actorModels.size});}
        const captions: (CaptionAnchor & {
            node: HTMLElement;
        })[] = [];
        const caption = (id: string, node: HTMLElement, v: Vector3, priority: number) => {
            node.hidden = Math.abs(v.z) > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
            if (node.hidden)
                return;
            let size = this.captionSizes.get(node);
            if (!size) {
                size = { width: node.offsetWidth, height: node.offsetHeight };
                this.captionSizes.set(node, size);
            }
            captions.push({ id, node, x: (v.x + 1) * this.host.clientWidth / 2, y: (1 - v.y) * this.host.clientHeight / 2, ...size, priority });
        };
        if (this.frame)
            for (const actor of this.frame.actors) {
                const label = this.labels.get(actor.id);
                if (!label)
                    continue;
                const p = this.actorModels.get(actor.id)?.position ?? new Vector3();
                caption(actor.id, label, new Vector3(p.x, p.y + 1.4, p.z).project(this.camera), actor.relation === 'ally' ? 0 : 1);
            }
        if (this.frame)
            for (const prop of this.frame.props) {
                const label = this.placeLabels.get(prop.id);
                if (!label)
                    continue;
                if (this.camera.zoom < .6) {
                    label.hidden = true;
                    continue;
                }
                const p = hexToGround(prop.cell, this.frame.layout);
                caption('place:' + prop.id, label, new Vector3(p.x, prop.kind.startsWith('doorway') ? 2.1 : 1.6, p.z).project(this.camera), 2);
            }
        for (const placed of captionLayout(captions, this.host.clientWidth, this.host.clientHeight)) {
            const node = captions.find(c => c.id === placed.id)!.node;
            node.hidden = placed.hidden;
            node.style.transform = `translate(${placed.x}px,${placed.y}px) translate(-50%,-100%)`;
        }
        this.annotations.update(this.renderClock, cell => { const p = hexToGround(cell, this.frame?.layout ?? 'local'), v = new Vector3(p.x, 1.7, p.z).project(this.camera); return { x: (v.x + 1) * this.host.clientWidth / 2, y: (1 - v.y) * this.host.clientHeight / 2, visible: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && Math.abs(v.z) <= 1 }; });
        this.pins.update(pin => { const p = hexToGround(pin.cell, this.frame?.layout ?? 'local'), scale = this.frame?.layout === 'world' ? 25 : 36, v = new Vector3(p.x + pin.offset.x / scale, .08, p.z + pin.offset.y / scale).project(this.camera); return { x: (v.x + 1) * this.host.clientWidth / 2, y: (1 - v.y) * this.host.clientHeight / 2, visible: this.camera.zoom >= .8 && Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && Math.abs(v.z) <= 1 }; });
    };
    private cutaway(blend: number) {
        if (!this.frame || this.frame.level === 1)
            return;
        const facing = this.camera.position.clone().sub(this.controls.target);
        facing.y = 0;
        facing.normalize();
        const viewDirection = this.camera.getWorldDirection(new Vector3());
        for (const model of this.props.children) {
            if (this.frame.level === 3 && model.userData.kind === 'wall') {
                const near = model.position.clone().sub(this.controls.target).dot(facing) > -.25;
                model.scale.y += ((near ? .25 : 1) - model.scale.y) * blend;
            }
            const roof = model.getObjectByName('roof');
            if (!roof)
                continue;
            if (this.frame.level === 3) {
                roof.visible = false;
                continue;
            }
            model.updateMatrixWorld(true);
            const bounds = new Box3().setFromObject(roof);
            let occludes = false;
            for (const actor of this.actorModels.values()) {
                const head = actor.position.clone().add(new Vector3(0, 1, 0)), origin = head.clone().addScaledVector(viewDirection, -100), hit = new Ray(origin, viewDirection).intersectBox(bounds, new Vector3());
                if (hit && hit.distanceTo(origin) < 100) {
                    occludes = true;
                    break;
                }
            }
            roof.visible = !occludes;
        }
    }
    private saveCamera() {
        if (this.cameraScene)
            cameraMemory.save(this.cameraScene, { position: this.camera.position.toArray(), target: this.controls.target.toArray(), zoom: this.camera.zoom });
    }
    dispose() {
        if (this.dead)
            return;
        this.saveCamera();
        this.dead = true;
        cancelAnimationFrame(this.raf);
        this.observer.disconnect();
        this.controls.dispose();
        document.removeEventListener('visibilitychange', this.visibility);
        const c = this.renderer.domElement;
        c.removeEventListener('pointerdown', this.down);
        c.removeEventListener('pointerup', this.up);
        c.removeEventListener('pointermove', this.move);
        c.removeEventListener('pointercancel', this.cancel);
        c.removeEventListener('pointerleave', this.leave);
        c.removeEventListener('webglcontextlost', this.contextLost);
        c.removeEventListener('webglcontextrestored', this.contextRestored);
        for (const node of [...this.labels.values(), ...this.placeLabels.values()])
            node.remove();
        this.clear(this.ground);
        this.clear(this.props);
        this.annotations.dispose();
        this.pins.dispose();
        this.effects.dispose();
        this.auras.dispose();
        this.environment.dispose();
        this.ambient.dispose();
        this.retiring.clear();
        this.clear(this.marks);
        for (const value of this.lines.values())
            value.dispose();
        for (const value of this.disposables)
            value.dispose();
        this.actorAnimator.clear();
        this.propAnimator.clear();
        this.library.dispose();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        c.remove();
    }
}
