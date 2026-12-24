// Supply the card with the facts and sources selected from its register entry.

import { REPLACEMENT_NONE } from "../../../shared/consts/replacement-status.mjs";
import { resolveSourcePageAddress } from "../../../shared/sources/source-addresses.mjs";
import {
	DAY_ANNOUNCED,
	FIELD_REPLACEMENT,
	FIELD_REPLACEMENT_STATUS,
	GROUP_RENAMED,
	KIND_RENAME,
} from "../../consts/register-vocabulary.mjs";
import {
	buildCardDays,
	buildCardFacts,
	buildCitations,
	renderEntryCardView,
	resolveDateWordKey,
	resolveKeyDay,
	resolveSearchReplacement,
} from "../../features/register/register.mjs";
import { readRawWord } from "../content/locales.mjs";
import { registerRenderers } from "../content/register-presentation.mjs";

export function renderEntryCard(registerEntry, state) {
	const { record } = registerEntry;
	const isRename = registerEntry.kind === KIND_RENAME;
	const replacement = isRename
		? GROUP_RENAMED
		: record[FIELD_REPLACEMENT_STATUS];
	const name = isRename ? record.new_name : record[FIELD_REPLACEMENT];
	const [day, kind] = resolveKeyDay(registerEntry);
	return renderEntryCardView({
		registerEntry,
		state,
		details: {
			facts: buildCardFacts(registerEntry),
			days: buildCardDays(registerEntry),
			citations: buildCitations(registerEntry, resolveSourcePageAddress),
			date:
				day && kind !== DAY_ANNOUNCED
					? { day, key: resolveDateWordKey(kind, state) }
					: null,
			replacement: resolveSearchReplacement({
				status: replacement,
				name,
				arrow: name ? readRawWord("row.arrow") : "",
				noReplacement:
					replacement === REPLACEMENT_NONE
						? readRawWord("row.noReplacement")
						: "",
				missingDestination: "",
			}),
		},
		words: registerRenderers,
	});
}
