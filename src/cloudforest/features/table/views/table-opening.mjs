import { PAUSE_RULES, RULES_OPEN } from "../consts/table-markup.mjs";

export const paintRulesAddress = (page, findElement, address) => {
	for (const link of [
		page.getElementById(RULES_OPEN),
		findElement(PAUSE_RULES),
	])
		link.href = address;
};
