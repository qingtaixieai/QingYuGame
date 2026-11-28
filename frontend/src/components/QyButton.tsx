import { forwardRef, useEffect, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties } from 'react';
import { ButtonPress, playButtonPress } from './buttonFeedback';
import frame from './assets/qingyu-button-frame.png';
import './QyButton.css';

export interface QyButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger';
}

/** Native activation stays with the browser (including forms and assistive input). */
export const QyButton = forwardRef<HTMLButtonElement, QyButtonProps>(function QyButton({
  variant = 'primary', type = 'button', disabled = false, className = '', children,
  onPointerDown, onPointerUp, onPointerCancel, onLostPointerCapture, onPointerLeave,
  onKeyDown, onKeyUp, onBlur, style, ...props
}, ref) {
  const gesture = useRef(new ButtonPress());
  const [pressed, setPressed] = useState(false);
  const [rebounding, setRebounding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = () => {
    gesture.current.cancel();
    clearTimeout(timer.current);
    setPressed(false);
    setRebounding(false);
  };
  const begin = (source: string, repeat = false) => {
    if (!gesture.current.begin(source, disabled, repeat)) return;
    clearTimeout(timer.current);
    setRebounding(false);
    setPressed(true);
    playButtonPress();
  };
  const end = (source: string) => {
    if (!gesture.current.end(source)) return;
    setPressed(false);
    setRebounding(true);
    timer.current = setTimeout(() => setRebounding(false), 150);
  };
  useEffect(() => {
    if (disabled) cancel();
  }, [disabled]);
  useEffect(() => {
    const reset = () => cancel();
    const hidden = () => { if (document.hidden) reset(); };
    const pointerEnd = (event: PointerEvent) => {
      if (gesture.current.end(`pointer:${event.pointerId}`)) reset();
    };
    window.addEventListener('blur', reset);
    window.addEventListener('pointerup', pointerEnd);
    window.addEventListener('pointercancel', pointerEnd);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      gesture.current.cancel();
      clearTimeout(timer.current);
      window.removeEventListener('blur', reset);
      window.removeEventListener('pointerup', pointerEnd);
      window.removeEventListener('pointercancel', pointerEnd);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  const keySource = (key: string) => key === ' ' ? 'Space' : key === 'Enter' ? 'Enter' : null;
  return <button {...props} ref={ref} type={type} disabled={disabled}
    className={`qy-button qy-button--${variant} ${className}`}
    style={{ '--qy-button-frame': `url("${frame}")`, ...style } as CSSProperties}
    data-qy-pressed={pressed && !disabled || undefined}
    data-qy-rebounding={rebounding && !disabled || undefined}
    onPointerDown={event => {
      if (disabled) return;
      onPointerDown?.(event);
      if (!event.defaultPrevented && event.button === 0 && event.isPrimary) {
        begin(`pointer:${event.pointerId}`);
      }
    }}
    onPointerUp={event => { if (disabled) return; end(`pointer:${event.pointerId}`); onPointerUp?.(event); }}
    onPointerCancel={event => { cancel(); if (!disabled) onPointerCancel?.(event); }}
    onLostPointerCapture={event => {
      // A normal pointerup already ended the gesture; do not cut off its rebound.
      if (gesture.current.end(`pointer:${event.pointerId}`)) cancel();
      if (!disabled) onLostPointerCapture?.(event);
    }}
    onPointerLeave={event => { cancel(); if (!disabled) onPointerLeave?.(event); }}
    onKeyDown={event => {
      if (disabled) return;
      onKeyDown?.(event);
      const source = keySource(event.key);
      if (source && !event.defaultPrevented) begin(source, event.repeat);
    }}
    onKeyUp={event => {
      if (disabled) return;
      const source = keySource(event.key);
      if (source) end(source);
      onKeyUp?.(event);
    }}
    onBlur={event => { cancel(); onBlur?.(event); }}>
    <span className="qy-button__surface" aria-hidden="true" />
    <span className="qy-button__content">{children}</span>
  </button>;
});
