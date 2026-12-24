export const iconAppearance = (selector) => {
	return [...document.querySelectorAll(selector)]
		.filter((icon) => icon.checkVisibility())
		.map((icon) => {
			const frame = icon.parentElement;
			const bounds = icon.getBoundingClientRect();
			const backing = frame.getBoundingClientRect();
			const iconStyle = getComputedStyle(icon);
			const frameStyle = getComputedStyle(frame);
			const inView =
				bounds.bottom > 0 &&
				bounds.top < innerHeight &&
				bounds.right > 0 &&
				bounds.left < innerWidth;
			const hasPixels = icon.complete && icon.naturalWidth > 0;
			return {
				path: icon.getAttribute("src"),
				hasPixels: hasPixels || (!inView && icon.loading === "lazy"),
				effect: iconStyle.filter,
				opacity: iconStyle.opacity,
				clip: iconStyle.clipPath,
				frameEffect: frameStyle.filter,
				radius: parseFloat(frameStyle.borderRadius),
				contained:
					bounds.left >= backing.left &&
					bounds.right <= backing.right &&
					bounds.top >= backing.top &&
					bounds.bottom <= backing.bottom,
			};
		});
};
