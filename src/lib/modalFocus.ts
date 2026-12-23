const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

export function focusableElements(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => {
    if (element.getAttribute('aria-hidden') === 'true') return false;
    return element.tabIndex >= 0;
  });
}

export function nextTabTarget(
  elements: HTMLElement[],
  active: Element | null,
  shiftKey: boolean,
): HTMLElement | null {
  if (elements.length === 0) return null;
  const index = elements.findIndex((element) => element === active);
  if (shiftKey) {
    if (index <= 0) return elements[elements.length - 1];
    return elements[index - 1];
  }
  if (index === -1 || index === elements.length - 1) return elements[0];
  return elements[index + 1];
}

export function nextTabIndex(current: number, key: string, length: number): number | null {
  if (length === 0) return null;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1) % length;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current - 1 + length) % length;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  return null;
}
