export type CaptionAnchor = {
    id: string;
    x: number;
    y: number;
    width: number;
    height: number;
    priority: number;
};
/** Pure screen-space stacking: actor names win, lower-priority location labels yield. */
export function captionLayout(items: readonly CaptionAnchor[], width: number, height: number) {
    const placed: {
        left: number;
        right: number;
        top: number;
        bottom: number;
    }[] = [];
    return [...items].sort((a, b) => a.priority - b.priority).map(item => {
        const w = Math.min(width, item.width), x = Math.max(w / 2, Math.min(width - w / 2, item.x));
        let bottom = Math.min(height, item.y);
        for (let tries = 0; tries <= items.length; tries++) {
            const overlaps = placed.filter(p => x - w / 2 < p.right + 2 && x + w / 2 > p.left - 2 && bottom - item.height < p.bottom + 2 && bottom > p.top - 2);
            if (!overlaps.length)
                break;
            bottom = Math.min(...overlaps.map(p => p.top - 3));
        }
        const hidden = bottom < item.height;
        if (!hidden)
            placed.push({ left: x - w / 2, right: x + w / 2, top: bottom - item.height, bottom });
        return { id: item.id, x, y: bottom, hidden };
    });
}
