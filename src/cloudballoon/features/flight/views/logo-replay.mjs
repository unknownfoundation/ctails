// Paint each stage of the masthead's replay.
export const paintLogoReplaying = (aerostat) =>
	aerostat.classList.add("is-up", "is-again");

export const paintLogoRaised = (aerostat) => aerostat.classList.add("is-up");

export const paintLogoRest = (aerostat) =>
	aerostat.classList.remove("is-again");
