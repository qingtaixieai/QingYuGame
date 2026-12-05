import type { Hex } from '../../../types';
import type { CombatNumber } from '../../battle/vfx/combatNumbers';
export type RenderEffects = {
    meteors?: readonly {
        id: string;
        cell: Hex;
    }[];
    numbers?: readonly CombatNumber[];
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
