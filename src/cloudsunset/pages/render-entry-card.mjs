// Supply the card with the facts and sources selected from its register entry.

import { REPLACEMENT_NONE } from "../../shared/consts/replacement-status.mjs";
import { resolveSourcePageAddress } from "../../shared/sources/source-addresses.mjs";
import {
	DAY_ANNOUNCED,
	FIELD_REPLACEMENT,
	FIELD_REPLACEMENT_STATUS,
	GROUP_RENAMED,
	KIND_RENAME,
} from "../consts/register-vocabulary.mjs";
import {
	prepareCardDays,
	prepareCardFacts,
	prepareCitations,
	renderEntryCardView,
	resolveDateWordKey,
	resolveKeyDay,
	resolveSearchReplacement,
} from "../features/register/register.mjs";
import { readRawWord } from "./locales.mjs";
import { registerWords } from "./register-presentation.mjs";

export function renderEntryCard(item, state) {
	const { record } = item;
	const isRename = item.kind === KIND_RENAME;
	const replacement = isRename
		? GROUP_RENAMED
		: record[FIELD_REPLACEMENT_STATUS];
	const name = isRename ? record.new_name : record[FIELD_REPLACEMENT];
	const [day, kind] = resolveKeyDay(item);
	return renderEntryCardView(
		item,
		state,
		{
			facts: prepareCardFacts(item),
			days: prepareCardDays(item),
			citations: prepareCitations(item, resolveSourcePageAddress),
			date:
				day && kind !== DAY_ANNOUNCED
					? { day, key: resolveDateWordKey(kind, state) }
					: null,
			replacement: resolveSearchReplacement(
				replacement,
				name,
				name ? readRawWord("row.arrow") : "",
				replacement === REPLACEMENT_NONE
					? readRawWord("row.noReplacement")
					: "",
				"",
			),
		},
		registerWords,
	);
}
