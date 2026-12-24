// The link follows the date label painted by the dial before a visitor copies or opens it.
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../../../shared/consts/replacement-status.mjs";
import { buildWebSearch } from "../../../../shared/sources/web-search.mjs";
import {
	KIND_ENTRY,
	KIND_VERSION,
} from "../../../consts/register-vocabulary.mjs";
import { readRegister } from "../adapters/register-page.mjs";
import {
	readLinkDate,
	readRetirementLinks,
} from "../adapters/retirement-links.mjs";
import { resolveSearchReplacement } from "../engine/entry-details.mjs";
import { resolveDatedEntryGroup } from "../engine/entry-status.mjs";
import { paintRetirementLink } from "../views/retirement-link.mjs";

let retirementQuestions;

export function updateRetirementQuestions(day) {
	const { words } = readRegister();
	for (const { link, subject, finish, when } of retirementQuestions) {
		const moment = resolveDatedEntryGroup(finish, day);
		const state = readLinkDate(when);
		const { href } = buildWebSearch(
			{ ...subject, moment, state },
			(key) => words.webSearch[key],
		);
		paintRetirementLink(link, href);
	}
}

export function indexRetirementQuestions() {
	retirementQuestions = readRetirementLinks().map(
		({
			link,
			service,
			isVersion,
			move,
			moveName,
			arrow,
			none,
			noReplacement,
			finish,
			when,
		}) => {
			const subject = {
				type: "entry",
				kind: isVersion ? KIND_VERSION : KIND_ENTRY,
				service,
				...resolveSearchReplacement(
					move
						? REPLACEMENT_NAMED
						: none
							? REPLACEMENT_NONE
							: REPLACEMENT_NOT_RECORDED,
					moveName,
					arrow,
					noReplacement,
					undefined,
				),
			};
			return {
				link,
				subject,
				finish,
				when,
			};
		},
	);
}
