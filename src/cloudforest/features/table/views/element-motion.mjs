export const hasAnimationSupport = (element) => Boolean(element.animate);

export const startElementAnimation = (element, frames, timing) =>
	element.animate(frames, timing);
