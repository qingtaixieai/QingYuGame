import type { Hex } from '../../../types';
import type { CombatNumber } from '../../battle/vfx/combatNumbers';
import type {MotionEvent} from '../animation/MotionTimeline';
import type {VisualNumber} from '../animation/AnimationEvents';
export type RenderEffects = {
    meteors?: readonly {
        id: string;
        cell: Hex;
    }[];
    numbers?: readonly VisualNumber[];
    actions?: readonly MotionEvent[];
    clock?:number;
    exitRing?: readonly {
        hex: Hex;
        directions: readonly number[];
        anchor?: Hex | null;
    }[];
    ringClosing?: boolean;
    entryPulse?: {
        id: string;
        cell: Hex;
    };
};
