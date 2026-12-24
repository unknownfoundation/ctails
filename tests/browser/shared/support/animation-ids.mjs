export const animationIds = (started, loopsOnly, { activeOnly = true } = {}) =>
	[...started.values()]
		.filter(
			({ animation, active }) =>
				(!activeOnly || active) &&
				animation.type !== "CSSTransition" &&
				(!loopsOnly ||
					(animation.source && animation.source.iterations === undefined)),
		)
		.map(({ animation }) => animation.id);
