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

export const applyRetirementQuestions = (day) => {
	const { registerPayload } = readRegister();
	for (const { link, subject, finish, when } of retirementQuestions) {
		const moment = resolveDatedEntryGroup(finish, day);
		const state = readLinkDate(when);
		const { href: linkAddress } = buildWebSearch(
			{ ...subject, moment, state },
			(key) => registerPayload.webSearch[key],
		);
		paintRetirementLink(link, linkAddress);
	}
};

export const buildRetirementQuestionIndex = () => {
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
			const resolveReplacementStatus = () => {
				if (move) {
					return REPLACEMENT_NAMED;
				}
				if (none) {
					return REPLACEMENT_NONE;
				}
				return REPLACEMENT_NOT_RECORDED;
			};
			const subject = {
				type: "entry",
				kind: isVersion ? KIND_VERSION : KIND_ENTRY,
				service,
				...resolveSearchReplacement({
					status: resolveReplacementStatus(),
					name: moveName,
					arrow,
					noReplacement,
					missingDestination: undefined,
				}),
			};
			return {
				link,
				subject,
				finish,
				when,
			};
		},
	);
};
