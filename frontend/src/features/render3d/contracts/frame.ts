import type { Hex, BlockedEdge, FerryState } from '../../../types';
import type { GridLayout } from '../picking/hex';
import type { RenderEffects } from './effects';
import type {AppearanceSpec} from '../animation/appearance';
import type {MotionFeed} from '../animation/AnimationEvents';
/** Render-only snapshot: never authoritative movement, damage or inventory. */
export type RenderActor = Hex & {
    id: string;
    name: string;
    color: string;
    hp: number;
    maxHp: number;
    life: string;
    kind?: string;
    species?: string | null;
    weapon?: string | null;
    offhand?: string | null;
    body?: string | null;
    appearance?: AppearanceSpec;
    moving?: boolean;
    aboard?: boolean;
    activity?:string;
    statuses?:readonly string[];
    shieldRaised?: boolean;
    relation?: 'ally' | 'neutral' | 'hostile';
};
export type RenderProp = {
    id: string;
    cell: Hex;
    kind: string;
    label?: string;
    depleted?: boolean;
    readyAt?: number;
    offset?: {
        x: number;
        z: number;
    };
    footprint?: readonly Hex[];
    interactive?: boolean;
    open?:boolean;
};
export type RenderAnnotation = {
    id: string;
    cell: Hex;
    kind: 'progress' | 'emote' | 'result';
    text?: string;
    code?: string;
    targetId?:string;
    actorId?:string;
    startedAt?: number;
    dueAt?: number;
    expiresAt?: number;
};
export type RenderPin = {
    id: string;
    cell: Hex;
    label: string;
    number: number;
    visible: boolean;
    offset: {
        x: number;
        y: number;
    };
};
export type RenderFrame = {
    id: string;
    layout: GridLayout;
    level: number;
    cells: readonly (Hex & {
        terrain: string;
        walkable?: boolean;
        road?: boolean;
    })[];
    actors: readonly RenderActor[];
    props: readonly RenderProp[];
    blockedEdges?: readonly BlockedEdge[];
    selected?: Hex | null;
    route?: readonly Hex[];
    ranges?: readonly Hex[];
    danger?: readonly Hex[];
    ferry?: FerryState | null;
    clockOffset?: number; // serverTime - Date.now(), milliseconds
    annotations?: readonly RenderAnnotation[];
    interactions?: readonly RenderPin[];
    activeComponent?: string | null;
    battle?: boolean;
    effects?: RenderEffects;
    motion?: MotionFeed;
    clock?:number;
};
