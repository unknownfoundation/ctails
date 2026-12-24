export function showOpeningLight(table) {
	table.classList.remove("m-lit");
	table.classList.add("m-light");
}

export const showTableLit = (table) => table.classList.add("m-lit");

export const clearOpeningLight = (table) =>
	table.classList.remove("m-light", "m-lit");

export const readOpeningLightAnimations = (table) =>
	Array.from(table.querySelectorAll(".dark,.rays")).flatMap((element) =>
		element.getAnimations(),
	);
