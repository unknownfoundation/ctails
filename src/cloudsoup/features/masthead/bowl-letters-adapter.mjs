export function connectBowlLetters(masthead, { browser, css }) {
	const logo = masthead?.querySelector(".masthead-logo");
	return {
		logo,
		readNames: () => masthead.dataset.bowlNames,
		readWidth: () => logo.offsetWidth,
		readBounds: () => ({
			left: logo.offsetLeft,
			top: logo.offsetTop,
			width: logo.offsetWidth,
			height: logo.offsetHeight,
		}),
		hasLetters: () => Boolean(masthead.querySelector(".soup-bits")),
		onPress: (raise) => logo.addEventListener("click", raise),
		delay: () => css("--logo-start"),
		schedule: (callback, delay) => browser.setTimeout(callback, delay),
	};
}
