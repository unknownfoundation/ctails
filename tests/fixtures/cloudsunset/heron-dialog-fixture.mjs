export const heronFixture = (withObserver) => {
	const bird = new EventTarget();
	const classes = new Set();
	const starts = [];
	bird.getBoundingClientRect = () => ({
		left: 0,
		right: 20,
		top: 0,
		bottom: 20,
	});
	bird.classList = {
		contains: (name) => classes.has(name),
		remove: (name) => classes.delete(name),
		add: (name) => {
			classes.add(name);
			starts.push(name);
		},
	};
	let reportBirdVisibility;
	class Observer {
		constructor(callback) {
			this.callback = callback;
		}
		observe(target) {
			if (target === bird) {
				reportBirdVisibility = (isIntersecting) =>
					this.callback([{ target, isIntersecting }]);
			}
		}
	}
	return {
		bird,
		starts,
		// Every browser has a mutation observer; only some lack one of what is in view.
		visibility: {
			MutationObserver: class {
				observe = () => undefined;
			},
			...(withObserver ? { IntersectionObserver: Observer } : {}),
		},
		comesIntoView: () => reportBirdVisibility?.(true),
		leavesView: () => reportBirdVisibility?.(false),
		endPeck: () =>
			bird.dispatchEvent(
				Object.assign(new Event("animationend"), {
					animationName: "peck-tilt",
				}),
			),
		isPecking: () => classes.has("is-peck"),
	};
};
