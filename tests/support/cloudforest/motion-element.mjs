export function motionElement() {
	const animations = [];
	return {
		animations,
		setAttribute() {},
		removeAttribute() {},
		getAnimations: () => animations,
		getBoundingClientRect: () => ({ x: 0, y: 0, width: 80, height: 112 }),
		animate(frames, timing) {
			const { promise, resolve } = Promise.withResolvers();
			const animation = {
				playState: "running",
				finished: promise,
				frames,
				timing,
				effect: { getKeyframes: () => frames },
				cancel() {},
				pause() {
					this.playState = "paused";
				},
				play() {
					this.playState = "running";
				},
				finish() {
					this.playState = "finished";
					resolve();
				},
			};
			animations.push(animation);
			return animation;
		},
	};
}
