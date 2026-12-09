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
  let error = null, informationNotice = null, returnFocus = null, announcement = 0;
  const readCurrentNotice = () => error ?? informationNotice;
  const isOpen = () => plate.matches(':popover-open');

  function reserveRoom() {
    if (!isOpen()) return;
    const inset = parseFloat(view.getComputedStyle(plate).bottom);
    root.style.setProperty('--notice-room', `calc(${plate.offsetHeight + inset}px + var(--notice-offset))`);
  }

  function placeHost() {
    const parent = [...modals].findLast(dialog => dialog.matches(':modal')) ?? document.body;
    if (host.parentElement === parent) return;
    const wasOpen = isOpen();
    const focused = document.activeElement;
    if (wasOpen) plate.hidePopover();
    parent.append(host);
    if (wasOpen) {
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
    if (!readCurrentNotice()) {
      plate.hidePopover();
      root.style.removeProperty('--notice-room');
    }
    plate.removeAttribute('data-enter');
    plate.removeAttribute('data-leave');
  });

  function render() {
    const message = readCurrentNotice();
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
    const shouldRestoreFocus = error ? document.activeElement === acknowledge : plate.contains(document.activeElement) &&
      document.activeElement !== acknowledge;
    if (shouldRestoreFocus) restoreFocus();
    retry.hidden = close.hidden = close.parentElement.hidden = !error;
    acknowledge.hidden = Boolean(error);
    if (error?.isRetryPending) retry.setAttribute('aria-disabled', 'true');
    else retry.removeAttribute('aria-disabled');
    if (!isOpen()) {
      plate.setAttribute('data-enter', '');
      plate.showPopover();
    }
    reserveRoom();
  }

  function dismiss() {
    if (error) error = null;
    else informationNotice = null;
    render();
  }

  retry.addEventListener('click', async () => {
    const message = error;
    if (!message || message.isRetryPending) return;
    message.isRetryPending = true;
    retry.setAttribute('aria-disabled', 'true');
    try {
      await message.retry();
      if (error === message) dismiss();
    } catch (failure) {
      console.error(failure);
      if (error === message) announce(message);
    } finally {
      if (error === message) retry.removeAttribute('aria-disabled');
      message.isRetryPending = false;
    }
  });
  close.addEventListener('click', dismiss);
  acknowledge.addEventListener('click', dismiss);

  return {
    show(message) {
      if (message.retry) {
        if (error?.isRetryPending && error.owner === message.owner && error.words === message.words) return;
        error = { ...message, isRetryPending: false };
      } else {
        if (informationNotice?.owner === message.owner && informationNotice.words === message.words) return;
        informationNotice = message;
        if (error) return;
      }
      render();
    },
    withdraw(owner) {
      if (informationNotice && informationNotice.owner === owner) {
        if (!error) { dismiss(); return; }
        informationNotice = null;
      }
      if (error && error.owner === owner) dismiss();
    },
    controls() {
      return readCurrentNotice() ? [...plate.querySelectorAll('button:not([hidden])')] : [];
    },
  };
}
