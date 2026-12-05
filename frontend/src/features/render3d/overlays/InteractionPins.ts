import type { RenderPin } from '../contracts/frame';
import { ButtonPress, playButtonPress } from '../../../components/buttonFeedback';
export class InteractionPins {
    private nodes = new Map<string, HTMLButtonElement>();
    private items: readonly RenderPin[] = [];
    constructor(private host: HTMLElement, private onPick: (item: RenderPin) => void) { }
    sync(items: readonly RenderPin[], active?: string | null) {
        this.items = items.filter(i => i.visible);
        const ids = new Set(this.items.map(i => i.id));
        for (const [id, node] of this.nodes)
            if (!ids.has(id)) {
                node.remove();
                this.nodes.delete(id);
            }
        for (const item of this.items) {
            let node = this.nodes.get(item.id);
            if (!node) {
                node = document.createElement('button');
                node.type = 'button';
                node.className = 'render3d-pin';
                const press = new ButtonPress();
                node.onpointerdown = e => {
                    if (press.begin('pointer:' + e.pointerId, false))
                        playButtonPress();
                };
                node.onpointerup = e => { press.end('pointer:' + e.pointerId); };
                node.onpointercancel = () => press.cancel();
                node.onblur = () => press.cancel();
                node.onkeydown = e => {
                    if ((e.key === 'Enter' || e.key === ' ') && press.begin('key:' + e.code, false, e.repeat))
                        playButtonPress();
                };
                node.onkeyup = e => { press.end('key:' + e.code); };
                node.onclick = e => {
                    e.stopPropagation();
                    const current = this.items.find(i => i.id === item.id);
                    if (current)
                        this.onPick(current);
                };
                this.host.append(node);
                this.nodes.set(item.id, node);
            }
            node.textContent = String(item.number);
            node.setAttribute('aria-label', `${item.number} ${item.label}`);
            node.setAttribute('aria-pressed', String(item.id === active));
            node.title = item.label;
        }
    }
    update(project: (item: RenderPin) => {
        x: number;
        y: number;
        visible: boolean;
    }) {
        const groups = new Map<string, RenderPin[]>();
        for (const item of this.items) {
            const key = `${item.cell.q},${item.cell.r}`, group = groups.get(key) ?? [];
            group.push(item);
            groups.set(key, group);
        }
        for (const group of groups.values()) {
            const points = group.map(project), cx = points.reduce((x, p) => x + p.x, 0) / points.length, cy = points.reduce((y, p) => y + p.y, 0) / points.length;
            group.forEach((item, index) => { const node = this.nodes.get(item.id)!, count = group.length, x = group.length === 1 ? cx : cx + (index % 2 ? 24 : -24), y = cy + (count <= 2 ? 20 : Math.floor(index / 2) * 48 - 12); node.hidden = !points.some(p => p.visible); node.style.transform = `translate(${Math.max(24, Math.min(this.host.clientWidth - 24, x))}px,${Math.max(24, Math.min(this.host.clientHeight - 24, y))}px) translate(-50%,-50%)`; });
        }
    }
    dispose() {
        for (const node of this.nodes.values())
            node.remove();
        this.nodes.clear();
        this.items = [];
    }
}
