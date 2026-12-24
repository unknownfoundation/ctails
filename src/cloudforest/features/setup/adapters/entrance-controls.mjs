// The entrance adapter finds the groups and the logos on the opening page.
export const readGrowingGroups = (setup, selectElements) =>
	selectElements(".forest-band, .forest-row, .forest-side", setup);

export const readSetupLogo = (setup, findElement) =>
	setup && findElement(".masthead-large .masthead-logo", setup);

export const isTwinkling = (logo) => logo.classList.contains("motion-twinkle");

export function writeLogoTwinkle(logo, showsTwinkle) {
	if (showsTwinkle) logo.classList.add("motion-twinkle");
	else logo.classList.remove("motion-twinkle");
}

export function bindLogoPressListeners(selectElements, onPress) {
	selectElements(".masthead-logo:not(a .masthead-logo)").forEach((logo) => {
		logo.addEventListener("click", () => onPress(logo));
	});
}
