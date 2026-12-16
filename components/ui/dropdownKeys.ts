import type { KeyboardEvent } from 'react';

export function navigateDropdown(event: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  const root = (event.target as HTMLElement).closest('[data-dropdown]');
  if (!root) return;
  event.preventDefault();
  const direction = event.key === 'ArrowDown' ? 1 : -1;
  const trigger = root.querySelector<HTMLButtonElement>('button[aria-expanded]');
  if (trigger?.getAttribute('aria-expanded') === 'false') trigger.click();
  requestAnimationFrame(() => {
    const items = Array.from(root.querySelectorAll<HTMLButtonElement>('.dropdown-item:not(:disabled)'));
    if (!items.length) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = index < 0 ? (direction === 1 ? 0 : items.length - 1) : (index + direction + items.length) % items.length;
    items[next].focus();
  });
}
