// A popover outside a native modal is inert even when it paints above the modal.
export function bindNotices(document) {
  const root = document.documentElement;
  const view = document.defaultView;
  const host = document.getElementById('family-notices');
  const plate = host.querySelector('.family-notice');
  const words = plate.querySelector('.notice-words');
  const [retry, close, acknowledge] = plate.querySelectorAll('button');
  const [alert, status] = host.querySelectorAll('[role]');
  const modals = new Set();
  let error = null, info = null, returnFocus = null, announcement = 0;
  const current = () => error ?? info;
  const isOpen = () => plate.matches(':popover-open');

  function reserveRoom() {
    if (!isOpen()) return;
    const inset = parseFloat(view.getComputedStyle(plate).bottom);
    root.style.setProperty('--notice-room', `calc(${plate.offsetHeight + inset}px + var(--notice-offset))`);
  }

  function placeHost() {
    const parent = [...modals].findLast(dialog => dialog.matches(':modal')) ?? document.body;
    if (host.parentElement === parent) return;
    const open = isOpen();
    const focused = document.activeElement;
    if (open) plate.hidePopover();
    parent.append(host);
    if (open) {
      plate.showPopover();
      if (plate.contains(focused)) focused.focus({ preventScroll: true });
    }
  }

  document.addEventListener('beforetoggle', event => {
    const dialog = event.target;
    if (dialog.localName !== 'dialog') return;
    if (event.newState === 'open') modals.add(dialog);
    else modals.delete(dialog);
    queueMicrotask(placeHost);
  }, true);
  document.addEventListener('focusin', event => {
    if (!host.contains(event.target)) returnFocus = event.target;
  });
  new view.ResizeObserver(reserveRoom).observe(plate);
  view.addEventListener('resize', reserveRoom);

  function announce(message) {
    alert.textContent = status.textContent = '';
    const revision = ++announcement;
    if (!message) return;
    const region = message.retry ? alert : status;
    // Leave an empty paint between identical announcements.
    view.requestAnimationFrame(() => view.requestAnimationFrame(() => {
      if (announcement === revision) region.textContent = message.words;
    }));
  }

  function restoreFocus() {
    if (plate.contains(document.activeElement)) returnFocus?.focus({ preventScroll: true });
  }

  plate.addEventListener('animationend', event => {
    if (event.target !== plate) return;
    if (!current()) {
      plate.hidePopover();
      root.style.removeProperty('--notice-room');
    }
    plate.removeAttribute('data-enter');
    plate.removeAttribute('data-leave');
  });

  function render() {
    const message = current();
    placeHost();
    announce(message);
    if (!message) {
      restoreFocus();
      plate.inert = true;
      plate.removeAttribute('data-enter');
      plate.setAttribute('data-leave', '');
      return;
    }
    plate.inert = false;
    plate.removeAttribute('data-leave');
    plate.dataset.kind = error ? 'error' : 'info';
    words.textContent = message.words;
    if (message.label) words.dataset.label = message.label;
    else delete words.dataset.label;
    const hidesFocus = error ? document.activeElement === acknowledge : plate.contains(document.activeElement) &&
      document.activeElement !== acknowledge;
    if (hidesFocus) restoreFocus();
    retry.hidden = close.hidden = close.parentElement.hidden = !error;
    acknowledge.hidden = Boolean(error);
    if (error?.pending) retry.setAttribute('aria-disabled', 'true');
    else retry.removeAttribute('aria-disabled');
    if (!isOpen()) {
      plate.setAttribute('data-enter', '');
      plate.showPopover();
    }
    reserveRoom();
  }

  function dismiss() {
    if (error) error = null;
    else info = null;
    render();
  }

  retry.addEventListener('click', async () => {
    const message = error;
    if (!message || message.pending) return;
    message.pending = true;
    retry.setAttribute('aria-disabled', 'true');
    try {
      await message.retry();
      if (error === message) dismiss();
    } catch (failure) {
      console.error(failure);
      if (error === message) announce(message);
    } finally {
      if (error === message) retry.removeAttribute('aria-disabled');
      message.pending = false;
    }
  });
  close.addEventListener('click', dismiss);
  acknowledge.addEventListener('click', dismiss);

  return {
    show(message) {
      if (message.retry) {
        if (error?.pending && error.owner === message.owner && error.words === message.words) return;
        error = { ...message, pending: false };
      } else {
        if (info?.owner === message.owner && info.words === message.words) return;
        info = message;
        if (error) return;
      }
      render();
    },
    withdraw(owner) {
      if (info && info.owner === owner) {
        if (!error) { dismiss(); return; }
        info = null;
      }
      if (error && error.owner === owner) dismiss();
    },
    controls() {
      return current() ? [...plate.querySelectorAll('button:not([hidden])')] : [];
    },
  };
}
