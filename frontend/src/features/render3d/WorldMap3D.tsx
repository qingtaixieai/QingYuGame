import {resultMotion} from './animation/AnimationEvents';
import {visualActivity} from './animation/visualActivity';
import { useMemo, useRef, useCallback } from 'react';
import type { MapViewProps } from '../../MapView';
import { SceneSurface3D } from './SceneSurface3D';
import type { Renderer3D } from './core/Renderer';
import type { RenderFrame } from './contracts/frame';
import { cameraMemory } from './camera/CameraMemory';
import { worldProps } from './scenes/worldProps';
import { worldProgress, productionProgress, actionProgress } from '../../shared/actionProgress';
import type { RenderAnnotation } from './contracts/frame';
export default function WorldMap3D(props: MapViewProps) {
    const engine = useRef<Renderer3D | null>(null);
    const scenery = useMemo(() => worldProps(props.world, props.resources, Date.now() + props.clockOffset), [props.world, props.resources]);
    const own = props.players.find(p => p.id === props.me), progress = worldProgress(props.actions.find(a => a.accountId === props.me), props.me, props.resources) ?? (own ? productionProgress(props.production?.task, { me: props.me, version: props.world.version, world: own, sceneId: null, actor: own, objects: props.resources, loot: [...props.loot, ...(props.carriedCorpses ?? [])] }) : null);
    const annotations: RenderAnnotation[] = [...(progress && actionProgress(progress, Date.now() + props.clockOffset)?.short ? [{ ...progress, kind: 'progress' as const, text: progress.kind }] : []), ...props.emotes.flatMap(e => { const actor = props.players.find(p => p.id === e.accountId); return actor ? [{ id: `emote:${e.accountId}:${e.startedAt}`, cell: actor,actorId:e.accountId,startedAt:e.startedAt, kind: 'emote' as const, code: e.code, expiresAt: e.expiresAt }] : []; }), ...(props.results ?? []).filter(r => !r.sceneId && r.version === props.world.version).map(r => ({ id: r.id, cell: { q: r.q ?? r.worldQ, r: r.r ?? r.worldR }, kind: 'result' as const, text: r.message, expiresAt: r.happenedAt + 1800 }))];
    const frame = useMemo<RenderFrame>(() => ({ id: props.world.version,clock:Date.now()+props.clockOffset,motion:{actions:resultMotion((props.results??[]).filter(r=>!r.sceneId&&r.version===props.world.version)),impacts:{},activities:{}},effects:{actions:resultMotion((props.results??[]).filter(r=>!r.sceneId&&r.version===props.world.version)),clock:Date.now()+props.clockOffset}, layout: 'world', level: 1, cells: props.world.tiles, actors: props.players.map(p => ({ ...p, activity:visualActivity(props.visualActions?.find(a=>a.actor===p.id))??(props.actions.some(a=>a.accountId===p.id)?'chop':p.activity), name: p.username, aboard:!!props.ferry?.passengerIds.includes(p.id), relation: p.id === props.me ? 'ally' : 'neutral' })), props: [...scenery, ...props.loot.map(l => ({ id: l.id, cell: l, kind: l.kind, label: l.name })), ...props.battles.map(b => ({ id: b.id, cell: b, kind: 'battle-marker', label: '战斗中' })), ...(props.deathMark ? [{ id: 'death-mark', cell: props.deathMark, kind: 'death-marker', label: '死亡标记' }] : [])], selected: props.selected, route: props.route, blockedEdges: props.blockedEdges, ferry: props.ferry, clockOffset: props.clockOffset }), [props.results,props.visualActions,props.actions,props.world, props.players, scenery, props.selected, props.route, props.me, props.blockedEdges, props.ferry, props.clockOffset, props.loot, props.battles, props.deathMark]);
    const view = useMemo(() => ({ center: { x: 0, y: 0 }, zoom: 1, span: 800 }), [props.world.version]);
    const ready = useCallback((value: Renderer3D | null) => {
        engine.current = value;
        props.controls.current = value ? { zoom: factor => { value.zoom(factor); }, fit: () => value.fit(), locate: h => value.locate(h) } : null;
        if (value && !cameraMemory.get(props.world.version))
            value.fit();
    }, [props.controls, props.world.version]);
    return <SceneSurface3D frame={{ ...frame, annotations, interactions: props.interactions, activeComponent: props.activeComponent }} view={view} className="map-canvas" label="大陆3D地图" active={props.active} onReady={ready} onZoom={props.onZoom} onSelect={(h, id) => {
            const tile = props.world.tiles.find(t => t.q === h.q && t.r === h.r);
            if (tile)
                props.onSelect(tile, id);
        }}/>;
}
