export const installBrowserGlobals = (test, globals) => {
	const snapshots = Object.entries(globals).map(([name, value]) => ({
		name,
		value,
		previous: Object.getOwnPropertyDescriptor(globalThis, name),
	}));
	test.after(() => {
		for (const { name, previous } of snapshots) {
			if (previous) Object.defineProperty(globalThis, name, previous);
			else Reflect.deleteProperty(globalThis, name);
		}
	});
	for (const { name, value } of snapshots)
		Object.defineProperty(globalThis, name, { configurable: true, value });
};

export const buildPageNavigationProbe = () => {
	const requests = [];
	const location = {
		reload: () => requests.push("reload"),
		assign: (address) => requests.push(address),
		replace: (address) => requests.push(address),
		set href(address) {
			requests.push(address);
		},
	};
	return { location, requests };
};

export const buildMemoryStorage = (stored) => ({
	getItem: (key) => stored.get(key) ?? null,
	setItem: (key, value) => stored.set(key, value),
	removeItem: (key) => stored.delete(key),
});
