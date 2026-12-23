import React, { useEffect, useId, useRef } from 'react';
import CloseButton from './CloseButton';
import { focusableElements, nextTabTarget } from '../../../lib/modalFocus';
import styles from './Modal.module.scss';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'compact' | 'default' | 'wide' | 'fullscreen';
  title?: string;
}

const sizeClassMap: Record<string, string> = {
  compact: styles.sizeCompact,
  default: styles.sizeDefault,
  wide: styles.sizeWide,
  fullscreen: styles.sizeFullscreen,
};

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, children, size = 'default', title }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const previouslyFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocused.current = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const dialog = dialogRef.current;
    const heading = dialog?.querySelector('h1, h2, h3');
    if (heading && !heading.id) heading.id = titleId;

    const focusables = dialog ? focusableElements(dialog) : [];
    (focusables[0] ?? dialog)?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;

      const items = focusableElements(dialogRef.current);
      if (items.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const next = nextTabTarget(items, document.activeElement, event.shiftKey);
      const active = document.activeElement;
      const leaving = event.shiftKey
        ? active === items[0] || !dialogRef.current.contains(active)
        : active === items[items.length - 1] || !dialogRef.current.contains(active);
      if (leaving && next) {
        event.preventDefault();
        next.focus();
      }
    };

    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = 'unset';
      previouslyFocused.current?.focus();
    };
  }, [isOpen, onClose, titleId]);

  if (!isOpen) return null;

  const sizeClass = sizeClassMap[size] || '';

  return (
    <div
      className={styles.modalOverlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.modalContent} ${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={title || 'Dialog'}
        tabIndex={-1}
      >
        <CloseButton onClick={onClose} aria-label="Close modal" />
        {title ? <h2 id={titleId}>{title}</h2> : null}
        {children}
      </div>
    </div>
  );
};

export default Modal;
