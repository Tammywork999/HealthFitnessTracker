const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
let installed = false;

export function announce(message, { priority = 'polite' } = {}) {
  const region = document.querySelector('#appAnnouncements');
  if (!region) return;
  region.setAttribute('aria-live', priority);
  region.textContent = '';
  requestAnimationFrame(() => { region.textContent = String(message || ''); });
}

export function installAccessibility() {
  if (installed) return;
  installed = true;
  const region = document.createElement('div');
  region.id = 'appAnnouncements';
  region.className = 'visually-hidden';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-atomic', 'true');
  document.body.append(region);

  const lastFocused = new WeakMap();
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-open-dialog]');
    if (!trigger) return;
    const dialog = document.getElementById(trigger.dataset.openDialog);
    if (!(dialog instanceof HTMLDialogElement)) return;
    lastFocused.set(dialog, trigger);
    if (!dialog.open) dialog.showModal();
  });
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('pointerdown', event => { if (event.target === dialog) dialog.dataset.outsidePointer = 'true'; });
    dialog.addEventListener('click', event => {
      if (event.target === dialog && dialog.dataset.outsidePointer === 'true') {
        delete dialog.dataset.outsidePointer;
        dialog.close('cancel');
      }
    });
    dialog.addEventListener('close', () => {
      const trigger = lastFocused.get(dialog);
      if (trigger?.isConnected && !trigger.disabled) trigger.focus();
      lastFocused.delete(dialog);
    });
    dialog.addEventListener('cancel', () => { delete dialog.dataset.outsidePointer; });
    if (!dialog.getAttribute('aria-label') && !dialog.getAttribute('aria-labelledby')) {
      const heading = dialog.querySelector('h1,h2,h3');
      if (heading) {
        if (!heading.id) heading.id = `dialog-heading-${Math.random().toString(36).slice(2, 9)}`;
        dialog.setAttribute('aria-labelledby', heading.id);
      }
    }
  });

  window.addEventListener('error', event => {
    console.error('App runtime error:', event.error || event.message);
    announce('Something went wrong. Your saved data has not necessarily been changed; try again or reload the app.', { priority: 'assertive' });
  });
  window.addEventListener('unhandledrejection', event => {
    console.error('Unhandled app operation:', event.reason);
    announce('An operation could not be completed. Please try again.', { priority: 'assertive' });
  });

  // Use native dialog focus containment, but give keyboard users a predictable initial focus.
  document.addEventListener('focusin', event => {
    const dialog = event.target.closest?.('dialog[open]');
    if (!dialog || dialog.dataset.focusReady === 'true') return;
    dialog.dataset.focusReady = 'true';
    requestAnimationFrame(() => {
      const target = dialog.querySelector('[autofocus], input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])');
      target?.focus({ preventScroll: true });
    });
  });
  document.addEventListener('close', event => {
    if (event.target instanceof HTMLDialogElement) delete event.target.dataset.focusReady;
  }, true);

  // Avoid swallowing native keyboard shortcuts; this only repairs focus if a dialog is opened by code.
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const dialog = document.querySelector('dialog[open]');
    if (!dialog) return;
    const items = [...dialog.querySelectorAll(FOCUSABLE)].filter(node => node.getClientRects().length > 0);
    if (!items.length) { event.preventDefault(); dialog.focus(); return; }
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
}
