export const animationIds = (started, loopsOnly) =>
	[...started.values()]
		.filter(
			({ animation, active }) =>
				animation.type !== "CSSTransition" &&
				(!loopsOnly ||
					(active &&
						animation.source &&
						animation.source.iterations === undefined)),
		)
		.map(({ animation }) => animation.id);
