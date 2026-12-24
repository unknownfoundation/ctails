// The entrance adapter finds the groups and the logos on the opening page.
export const readGrowingGroups = (setup, selectElements) =>
	selectElements(".fband, .frow, .forest-side", setup);

export const readSetupLogo = (setup, findElement) =>
	setup && findElement(".masthead-large .masthead-logo", setup);

export const isTwinkling = (logo) => logo.classList.contains("m-twinkle");

export function writeLogoTwinkle(logo, showsTwinkle) {
	if (showsTwinkle) logo.classList.add("m-twinkle");
	else logo.classList.remove("m-twinkle");
}

export function writeLogoPressListeners(selectElements, onPress) {
	selectElements(".masthead-logo:not(a .masthead-logo)").forEach((logo) => {
		logo.addEventListener("click", () => onPress(logo));
	});
}
