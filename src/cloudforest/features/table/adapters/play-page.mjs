const STORAGE_EVENT = "storage";

export const bindPlayVisibility = (page, onVisibilityChange) =>
	page.addEventListener("visibilitychange", onVisibilityChange);

export const bindPlayPage = (page, handlers, view = window) => {
	page.addEventListener("focusin", (event) => handlers.onFocusIn(event.target));
	page.addEventListener("focusout", (event) =>
		handlers.focusOut(event.relatedTarget),
	);
	page.addEventListener("freeze", handlers.freeze);
	page.addEventListener("resume", () =>
		handlers.onResume().catch(handlers.onProblem),
	);
	view.addEventListener("pagehide", handlers.hide);
	view.addEventListener("pageshow", (event) => handlers.show(event.persisted));
	view.addEventListener(STORAGE_EVENT, (event) =>
		handlers.onStorage(event.key).catch(handlers.onProblem),
	);
};

export const readWakeLock = (browser = navigator) => browser.wakeLock;

export const loadScreenWakeLock = (wakeLock) => wakeLock.request("screen");

export const bindReleasedWakeLock = (lock, onRelease) =>
	lock.addEventListener("release", onRelease);
