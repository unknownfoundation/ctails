// The link follows the date label painted by the dial before a visitor copies or opens it.
import { ROW, ROW_NAME, indexOf, words } from "../../chronology/core.mjs";
import { resolveSearchReplacement } from "../../managers/register/entry-details.mjs";
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../chronology/register-vocabulary.mjs";
import { resolveDatedEntryGroup } from "../../chronology/entry-status.mjs";
import { buildWebSearch } from "../../../shared/views/sources/web-search.mjs";

const VERSION_ENTRY = "version";

let retirementQuestions;

export function updateRetirementQuestions(day) {
	for (const { link, subject, finish, when } of retirementQuestions) {
		const moment = resolveDatedEntryGroup(finish, day);
		const state =
			when.querySelector(".date-label").textContent +
			" " +
			when.querySelector("time").textContent;
		const { href } = buildWebSearch(
			{ ...subject, moment, state },
			(key) => words.webSearch[key],
		);
		if (link.getAttribute("href") !== href) link.setAttribute("href", href);
	}
}

export function indexRetirementQuestions() {
	retirementQuestions = [
		...document.querySelectorAll('.row[data-end] [data-web-search="entry"]'),
	].map((link) => {
		const row = link.closest(ROW);
		const move = row.querySelector(".row-move [data-field]");
		const none = row.querySelector(
			'.row-move [data-label="row.noReplacement"]',
		);
		const subject = {
			type: "entry",
			kind: row.closest("#version-deadlines") ? VERSION_ENTRY : "entry",
			service: row.querySelector(ROW_NAME).textContent,
			...resolveSearchReplacement(
				move
					? REPLACEMENT_NAMED
					: none
						? REPLACEMENT_NONE
						: REPLACEMENT_NOT_RECORDED,
				move?.textContent,
				move ? row.querySelector(".row-arrow").textContent : "",
				none?.textContent,
				undefined,
			),
		};
		return {
			link,
			subject,
			finish: indexOf(row.dataset.end),
			when: row.querySelector(".row-when"),
		};
	});
}
