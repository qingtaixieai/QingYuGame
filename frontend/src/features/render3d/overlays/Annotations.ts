import { emoteArt, emotePalette } from '../../../emotes';
import type { RenderAnnotation } from '../contracts/frame';
/** Screen-space progress/emotes/results; animation time is the existing server clock. */
export class Annotations {
    private nodes = new Map<string, HTMLElement>();
    private items: readonly RenderAnnotation[] = [];
    constructor(private host: HTMLElement) { }
    sync(items: readonly RenderAnnotation[]) {
        this.items = items;
        const ids = new Set(items.map(item => item.id));
        for (const [id, node] of this.nodes)
            if (!ids.has(id)) {
                node.remove();
                this.nodes.delete(id);
            }
        for (const item of items) {
            if (this.nodes.has(item.id))
                continue;
            const node = document.createElement('div');
            node.className = 'render3d-annotation ' + item.kind;
            if (item.kind === 'progress') {
                node.setAttribute('role', 'progressbar');
                node.setAttribute('aria-label', item.text ?? '行动进度');
                node.setAttribute('aria-valuemin', '0');
                node.setAttribute('aria-valuemax', '100');
                node.append(document.createElement('b'));
            }
            else if (item.kind === 'emote') {
                const art = emoteArt.find(a => a.code === item.code);
                node.setAttribute('aria-label', art?.name ?? '表情');
                const canvas = document.createElement('canvas');
                canvas.width = 12;
                canvas.height = 12;
                const context = canvas.getContext('2d');
                if (context && art)
                    art.pixels.forEach((row, y) => [...row].forEach((pixel, x) => {
                        const color = emotePalette[pixel];
                        if (color) {
                            context.fillStyle = color;
                            context.fillRect(x, y, 1, 1);
                        }
                    }));
                node.append(canvas);
            }
            else
                node.textContent = item.text ?? '';
            this.host.append(node);
            this.nodes.set(item.id, node);
        }
    }
    update(now: number, project: (cell: {
        q: number;
        r: number;
    }) => {
        x: number;
        y: number;
        visible: boolean;
    }) {
        for (const item of this.items) {
            const node = this.nodes.get(item.id);
            if (!node)
                continue;
            const p = project(item.cell);
            node.hidden = !p.visible || (item.expiresAt != null && now >= item.expiresAt);
            node.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-100%)`;
            if (item.kind === 'progress') {
                const fraction = Math.max(0, Math.min(1, (now - (item.startedAt ?? now)) / Math.max(1, (item.dueAt ?? now) - (item.startedAt ?? now))));
                node.firstElementChild!.setAttribute('style', `width:${fraction * 100}%`);
                node.setAttribute('aria-valuenow', String(Math.round(fraction * 100)));
            }
        }
    }
    dispose() {
        for (const node of this.nodes.values())
            node.remove();
        this.nodes.clear();
        this.items = [];
    }
}
