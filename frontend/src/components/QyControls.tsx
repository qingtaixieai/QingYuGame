import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes } from 'react';
import './QyControls.css';

export type QyPanelProps = HTMLAttributes<HTMLElement>;
export const QyPanel = forwardRef<HTMLElement, QyPanelProps>(function QyPanel({ className = '', ...props }, ref) {
  return <section {...props} ref={ref} className={`qy-panel ${className}`} />;
});

export interface QyChoiceProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}
/** Selection only: callers retain their existing click and keyboard semantics. */
export const QyChoice = forwardRef<HTMLButtonElement, QyChoiceProps>(function QyChoice({
  selected, type = 'button', className = '', ...props
}, ref) {
  return <button {...props} ref={ref} type={type}
    aria-pressed={selected ?? props['aria-pressed']} className={`qy-choice ${className}`} />;
});

export type QyInputProps = InputHTMLAttributes<HTMLInputElement>;
export const QyInput = forwardRef<HTMLInputElement, QyInputProps>(function QyInput({ className = '', ...props }, ref) {
  return <input {...props} ref={ref} className={`qy-field ${className}`} />;
});

export type QyTextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;
export const QyTextarea = forwardRef<HTMLTextAreaElement, QyTextareaProps>(function QyTextarea({ className = '', ...props }, ref) {
  return <textarea {...props} ref={ref} className={`qy-field ${className}`} />;
});
