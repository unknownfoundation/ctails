export const readVisitState = (view = window) => view.history?.state;

export const readVisitCount = (view = window) => view.history.length;

export const writeCurrentVisit = (state, view = window) =>
	view.history.replaceState(state, "");

export const writeCurrentVisitAddress = (state, address, view = window) =>
	view.history.replaceState(state, "", address);

export const writeNewVisit = (state, view = window) =>
	view.history.pushState(state, "");

export const applyPreviousVisit = (view = window) => view.history.back();

export const applyVisitOffset = (offset, view = window) =>
	view.history.go(offset);

export const bindHistoryReturn = (onReturn, view = window) =>
	view.addEventListener("popstate", onReturn);

export const writePageAddress = (address, current = location) =>
	current.assign(address);

export const readAddressFragment = (view = window) => view.location?.hash;

export const buildCurrentAddress = (query, current = location) =>
	current.pathname + (query ? "?" + query : "") + current.hash;
