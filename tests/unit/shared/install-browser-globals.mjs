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
