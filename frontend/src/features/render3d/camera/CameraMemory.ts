export type CameraState = {
    position: [
        number,
        number,
        number
    ];
    target: [
        number,
        number,
        number
    ];
    zoom: number;
};
const copy = (state: CameraState): CameraState => ({ position: [...state.position], target: [...state.target], zoom: state.zoom });
/** Per-page LRU. No backend state, credentials or persisted browser storage. */
export class CameraMemory {
    private entries = new Map<string, CameraState>();
    private limit: number;
    constructor(limit = 32) { this.limit = Math.max(1, limit); }
    save(key: string, state: CameraState) {
        this.entries.delete(key);
        this.entries.set(key, copy(state));
        while (this.entries.size > this.limit)
            this.entries.delete(this.entries.keys().next().value!);
    }
    get(key: string) {
        const state = this.entries.get(key);
        if (!state)
            return;
        this.entries.delete(key);
        this.entries.set(key, state);
        return copy(state);
    }
}
export const cameraMemory = new CameraMemory();
