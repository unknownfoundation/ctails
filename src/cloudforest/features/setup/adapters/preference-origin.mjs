export function readPreferenceOrigin(isSetupReviewActive, origin = window) {
	return { origin, ...(isSetupReviewActive ? { store: {} } : {}) };
}
