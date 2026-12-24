export const paintOpeningLightStart = (table) => {
	table.classList.remove("motion-lit");
	table.classList.add("motion-light");
};

export const paintTableLit = (table) => table.classList.add("motion-lit");

export const paintOpeningLightEnd = (table) =>
	table.classList.remove("motion-light", "motion-lit");
