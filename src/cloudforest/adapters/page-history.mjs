export const readVisitState = (view = window) => view.history?.state;

export const readVisitCount = (view = window) => view.history.length;

export const replaceVisit = (state, view = window) =>
	view.history.replaceState(state, "");

export const replaceVisitAddress = (state, address, view = window) =>
	view.history.replaceState(state, "", address);

export const pushVisit = (state, view = window) =>
	view.history.pushState(state, "");

export const backOneVisit = (view = window) => view.history.back();

export const goToVisit = (offset, view = window) => view.history.go(offset);

export const observeHistory = (onReturn, view = window) =>
	view.addEventListener("popstate", onReturn);

export const navigatePage = (address, current = location) =>
	current.assign(address);

export const readAddressFragment = (view = window) => view.location?.hash;

export const buildCurrentAddress = (query, current = location) =>
	current.pathname + (query ? "?" + query : "") + current.hash;
