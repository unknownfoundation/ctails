export const schedulePageInterval = (tick, delay, view = window) =>
	view.setInterval(tick, delay);

export const clearPageInterval = (interval, view = window) =>
	view.clearInterval(interval);

export const schedulePageTask = (task, delay, view = window) =>
	view.setTimeout(task, delay);

export const clearPageTask = (task, view = window) => view.clearTimeout(task);

export const schedulePageFrame = (draw, view = window) =>
	view.requestAnimationFrame(draw);

export const isPageHidden = (page) => page.hidden;

export const writePageReload = (address = location) => address.reload();

export const readPageSelection = (view = window) => String(view.getSelection());

export const scrollToPageTop = (view = window) =>
	view.scrollTo({ top: 0, behavior: "instant" });
