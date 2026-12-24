// Restart CSS motion between the two style observations, including for SVGs.
export const paintRestartedAnimation = (target, animation) => {
	target.classList.remove(animation);
	target.getBoundingClientRect();
	target.classList.add(animation);
};
