export const canAnimate = (element) => Boolean(element.animate);

export const animateElement = (element, frames, timing) =>
	element.animate(frames, timing);
