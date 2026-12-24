export function readPreferenceOrigin(reviewSetup, origin = window) {
	return { origin, ...(reviewSetup ? { store: {} } : {}) };
}
