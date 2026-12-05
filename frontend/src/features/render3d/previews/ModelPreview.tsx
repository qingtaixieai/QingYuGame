import { useEffect, useRef, useState, type ReactNode } from 'react';
import { is3D } from '../core/mode';
import type { PreviewSpec } from './PreviewQueue';
import './previews.css';
export function ModelPreview({ spec, fallback = null, className = '' }: {
    spec: PreviewSpec;
    fallback?: ReactNode;
    className?: string;
}) {
    const host = useRef<HTMLSpanElement>(null), [image, setImage] = useState<{
        key: string;
        url: string;
    }>();
    const actor = spec.actor, key = JSON.stringify([spec.kind, spec.code, actor?.color, actor?.kind, actor?.species, actor?.weapon, actor?.life, actor?.shieldRaised]);
    useEffect(() => {
        if (!is3D() || !host.current)
            return;
        let disposed = false, requested = false;
        const request = () => { if (requested)
            return; requested = true; void import('./PreviewQueue').then(m => m.preview(spec)).then(url => { if (!disposed)
            setImage({ key, url }); }).catch(() => { }); };
        const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) {
            observer.disconnect();
            request();
        } });
        observer.observe(host.current);
        return () => { disposed = true; observer.disconnect(); };
    }, [key]);
    if (!is3D())
        return fallback;
    return <span ref={host} className={'model-preview ' + className} aria-hidden="true">{image?.key === key ? <img src={image.url} alt="" draggable={false}/> : fallback}</span>;
}
