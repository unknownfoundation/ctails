// The opened card's link follows its already drawn date label.
import {
	DATE_LABEL,
	ROW,
	ROW_NAME,
	ROW_WHEN,
	VERSION_SECTION,
} from "../consts/register-selectors.mjs";
import { readRegister, readRegisterBrowser } from "./register-page.mjs";

export const readRetirementLinks = () => {
	const { document } = readRegisterBrowser();
	const { calculateDayIndex } = readRegister();
	return [
		...document.querySelectorAll(`${ROW}[data-end] [data-web-search="entry"]`),
	].map((link) => {
		const row = link.closest(ROW);
		const move = row.querySelector(".row-move [data-field]");
		const none = row.querySelector(
			'.row-move [data-label="row.noReplacement"]',
		);
		return {
			link,
			service: row.querySelector(ROW_NAME).textContent,
			isVersion: Boolean(row.closest(VERSION_SECTION)),
			move,
			moveName: move?.textContent,
			arrow: move ? row.querySelector(".row-arrow").textContent : "",
			none,
			noReplacement: none?.textContent,
			finish: calculateDayIndex(row.dataset.end),
			when: row.querySelector(ROW_WHEN),
		};
	});
};

export const readLinkDate = (when) =>
	when.querySelector(DATE_LABEL).textContent +
	" " +
	when.querySelector("time").textContent;
