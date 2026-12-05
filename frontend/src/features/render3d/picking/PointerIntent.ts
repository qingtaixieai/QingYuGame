type Pointer = {
    pointerId: number;
    clientX: number;
    clientY: number;
    button: number;
};
/** Client coordinates are CSS pixels regardless of devicePixelRatio. */
export class PointerIntent {
    private ids = new Set<number>();
    private start: Pointer | null = null;
    private dragged = false;
    get active() { return this.ids.size > 0; }
    down(e: Pointer) {
        this.ids.add(e.pointerId);
        if (this.ids.size > 1) {
            this.dragged = true;
            this.start = null;
        }
        else {
            this.dragged = false;
            this.start = e;
        }
    }
    move(e: Pointer) {
        if (this.start?.pointerId === e.pointerId && Math.hypot(e.clientX - this.start.clientX, e.clientY - this.start.clientY) > 6)
            this.dragged = true;
    }
    up(e: Pointer) { const start = this.start; this.move(e); this.ids.delete(e.pointerId); this.start = null; return e.button === 0 && !this.dragged && start?.pointerId === e.pointerId; }
    cancel(e: Pointer) { this.ids.delete(e.pointerId); this.start = null; this.dragged = true; }
}
