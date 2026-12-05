import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Hex } from '../../types';
import type { RenderFrame } from './contracts/frame';
import { Renderer3D, type View3D } from './core/Renderer';
import { groundToHex } from './picking/hex';
import './surface3d.css';
export type Surface3DProps = {
    frame: RenderFrame;
    view: View3D;
    className: string;
    label: string;
    host?: RefObject<HTMLDivElement | null>;
    active?: boolean;
    onSelect: (h: Hex, componentId?: string) => void;
    onHover?: (h: Hex | null) => void;
    onCancel?: () => void;
    onReady?: (renderer: Renderer3D | null) => void;
    canHover?: (h: Hex) => boolean;
    onZoom?: (zoom: number) => void;
};
export function SceneSurface3D(props: Surface3DProps) {
    const local = useRef<HTMLDivElement>(null), labels = useRef<HTMLDivElement>(null), engine = useRef<Renderer3D | null>(null), latest = useRef(props);
    latest.current = props;
    const [error, setError] = useState('');
    const focused = useRef<Hex | null>(null);
    useEffect(() => {
        const host = local.current, labelLayer = labels.current;
        if (!host || !labelLayer)
            return;
        let instance: Renderer3D | undefined;
        try {
            instance = new Renderer3D(host, labelLayer, (h, id) => latest.current.onSelect(h, id), h => { focused.current = h; latest.current.onHover?.(h); }, zoom => latest.current.onZoom?.(zoom));
            engine.current = instance;
            instance.update(latest.current.frame);
            instance.setView(latest.current.view);
            latest.current.onReady?.(instance);
        }
        catch (e) {
            setError('3D画面初始化失败。请检查WebGL2和硬件加速，或返回2D兼容版。');
            console.error(e);
        }
        return () => { latest.current.onReady?.(null); engine.current = null; instance?.dispose(); };
    }, []);
    useEffect(() => { engine.current?.update(props.frame); engine.current?.setView(props.view); engine.current?.setCanHover(props.canHover); }, [props.frame, props.view, props.canHover]);
    return <div ref={node => {
            local.current = node;
            if (props.host)
                props.host.current = node;
        }} className={`${props.className} render3d-surface`} data-renderer="three" data-scene-id={props.frame.id} data-selected-cell={props.frame.selected ? `${props.frame.selected.q},${props.frame.selected.r}` : undefined} aria-label={props.label} hidden={props.active === false} tabIndex={0} role="group" onKeyDown={event => {
            if (event.target !== event.currentTarget)
                return;
            if (event.key === 'Escape') {
                event.preventDefault();
                props.onCancel?.();
                return;
            }
            const deltas: Record<string, Hex> = { ArrowLeft: { q: -1, r: 0 }, ArrowRight: { q: 1, r: 0 }, ArrowUp: { q: 0, r: -1 }, ArrowDown: { q: 0, r: 1 } };
            const delta = deltas[event.key], h = focused.current ?? engine.current?.focusCell() ?? groundToHex({ x: props.view.center.x / (props.frame.layout === 'world' ? 25 : 36), z: props.view.center.y / (props.frame.layout === 'world' ? 25 : 36) }, props.frame.layout);
            if (delta) {
                event.preventDefault();
                focused.current = { q: h.q + delta.q, r: h.r + delta.r };
                props.onHover?.(focused.current);
            }
            else if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (props.frame.cells.some(c => c.q === h.q && c.r === h.r) || props.frame.effects?.exitRing?.some(c => c.hex.q === h.q && c.hex.r === h.r))
                    props.onSelect(h);
            }
        }}><div ref={labels} className="render3d-labels"/>{error && <p className="map-error" role="alert">{error} <a href={(() => { const url = new URL(location.href); url.searchParams.set('renderer', '2d'); return url.href; })()}>打开2D兼容版</a></p>}</div>;
}
