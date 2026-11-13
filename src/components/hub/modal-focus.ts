import { tick } from 'svelte';

interface ModalFocusOptions {
  isOpen: boolean;
  label: string;
  onClose: () => void;
  initialFocus?: string;
  restoreFocusTo?: HTMLElement | null;
  fallbackFocusTo?: HTMLElement | null;
}

const inactive = '[inert], [hidden], [aria-hidden="true"]';

/** Adds keyboard ownership to existing dialogs without changing their forms. */
export function modalFocus(node: HTMLElement, initialOptions: ModalFocusOptions) {
  let options = initialOptions;
  let isOpen = false;
  let revision = 0;
  let disposed = false;
  let previous: HTMLElement | null = null;
  let fallback: HTMLElement | null = null;

  function controls() {
    return Array.from(node.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]'))
      .filter(control => control.tabIndex >= 0 && !control.matches(':disabled, input[type="hidden"]') && !control.closest(inactive));
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!isOpen || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      options.onClose();
    } else if (event.key === 'Tab') {
      const focusable = controls();
      const first = focusable[0], last = focusable.at(-1);
      if (!focusable.length || !focusable.includes(document.activeElement as HTMLElement)
        || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
        if (!focusable.length) node.focus();
      }
    }
  }

  function update(next: ModalFocusOptions) {
    options = next;
    if (next.isOpen) {
      node.setAttribute('role', 'dialog');
      node.setAttribute('aria-modal', 'true');
      node.setAttribute('aria-label', next.label);
      node.setAttribute('tabindex', '-1');
    } else {
      for (const attribute of ['role', 'aria-modal', 'aria-label', 'tabindex']) node.removeAttribute(attribute);
    }
    if (isOpen === next.isOpen) return;
    isOpen = next.isOpen;
    const transition = ++revision;
    if (isOpen) {
      previous = next.restoreFocusTo ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
      fallback = next.fallbackFocusTo ?? null;
      void tick().then(() => {
        if (disposed || revision !== transition || !isOpen || !node.isConnected) return;
        const focusable = controls();
        const preferred = options.initialFocus ? node.querySelector<HTMLElement>(options.initialFocus) : null;
        (preferred && focusable.includes(preferred) ? preferred : focusable[0] ?? node).focus();
      });
    } else {
      const candidates = [previous, fallback];
      previous = null;
      fallback = null;
      void tick().then(() => {
        if (disposed || revision !== transition || isOpen) return;
        candidates.find(control => control?.isConnected && !control.closest(inactive) && !control.matches(':disabled'))?.focus();
      });
    }
  }

  node.addEventListener('keydown', handleKeydown);
  update(initialOptions);
  return {
    update,
    destroy() {
      disposed = true;
      revision++;
      node.removeEventListener('keydown', handleKeydown);
    },
  };
}
