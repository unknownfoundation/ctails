export const buildReviewPreferenceOrigin = (origin = window) => {
	const entries = new Map();
	return {
		origin,
		store: {
			getItem: (key) => entries.get(key) ?? null,
			setItem: (key, value) => {
				entries.set(key, value);
			},
			removeItem: (key) => {
				entries.delete(key);
			},
		},
	};
};
