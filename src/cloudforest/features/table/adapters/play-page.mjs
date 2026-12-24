const STORAGE_EVENT = "storage";

export function observePlayPage(page, handlers, view = window) {
	page.addEventListener("focusin", (event) => handlers.focusIn(event.target));
	page.addEventListener("focusout", (event) =>
		handlers.focusOut(event.relatedTarget),
	);
	page.addEventListener("freeze", handlers.freeze);
	page.addEventListener("resume", handlers.resume);
	view.addEventListener("pagehide", handlers.hide);
	view.addEventListener("pageshow", (event) => handlers.show(event.persisted));
	view.addEventListener(STORAGE_EVENT, (event) => handlers.storage(event.key));
}

export const readWakeLock = (browser = navigator) => browser.wakeLock;

export const requestScreenWakeLock = (wakeLock) => wakeLock.request("screen");

export const observeReleasedWakeLock = (lock, onRelease) =>
	lock.addEventListener("release", onRelease);
