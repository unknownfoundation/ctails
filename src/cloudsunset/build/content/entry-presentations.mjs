// The register's prepared row and card facts.
import { REPLACEMENT_NONE } from "../../../shared/consts/replacement-status.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { resolveSourcePageAddress } from "../../../shared/sources/source-addresses.mjs";
import { buildWebSearchLink } from "../../../shared/sources/web-search.mjs";
import {
	DAY_ANNOUNCED,
	SECTION_WORDS,
} from "../../consts/register-vocabulary.mjs";
import {
	buildCardDays,
	buildCitations,
	buildEntryCategoryFacts,
	buildReplacement,
	buildRowDate,
	buildRowIdentity,
	resolveDateWordKey,
	resolveKeyDay,
	resolveSearchReplacement,
} from "../../features/register/register.mjs";
import { renderDayMonthYear } from "../templates/date-text.mjs";
import { readRawWord, renderWord } from "./locales.mjs";
import { resolveEntryEndUrgency } from "./register-model.mjs";

const buildEntryCard = (registerEntry, state, replacement) => {
	const keyDay = resolveKeyDay(registerEntry);
	const citations = buildCitations(registerEntry, (address) =>
		resolveSourcePageAddress(address),
	);
	const hasName = Boolean(citations.name.trim());
	let webSearchLink = null;
	if (hasName && replacement && keyDay) {
		const { status, name } = replacement;
		const [day, kind] = keyDay;
		const date =
			day && kind !== DAY_ANNOUNCED
				? { day, key: resolveDateWordKey(kind, state) }
				: null;
		const statusWord = readRawWord(SECTION_WORDS[state]);
		const shownState = date
			? `${readRawWord(date.key)} ${renderDayMonthYear(date.day)}`
			: statusWord;
		const searchReplacement = resolveSearchReplacement({
			status,
			name,
			arrow: name ? readRawWord("row.arrow") : "",
			noReplacement:
				status === REPLACEMENT_NONE ? readRawWord("row.noReplacement") : "",
			missingDestination: undefined,
		});
		const subject = {
			type: "entry",
			kind: registerEntry.kind,
			moment: state,
			replacement: searchReplacement.replacement,
			service: citations.name,
			state: shownState,
			destination: searchReplacement.destination,
		};
		webSearchLink = buildWebSearchLink(subject, subject, readRawWord);
	}
	return {
		registerEntry,
		details: {
			facts: buildEntryCategoryFacts(registerEntry),
			days: buildCardDays(registerEntry),
			citations: hasName ? citations : { ...citations, name: null, ref: null },
			webSearchLink,
		},
	};
};

export const buildEntryRows = (
	registerEntries,
	{ checkedOn, icons, deferArtwork },
) => {
	return registerEntries.map((registerEntry) => {
		const identity = buildRowIdentity(registerEntry, checkedOn);
		const replacement = buildReplacement(registerEntry);
		const searchName = identity.isRename
			? (replacement
					? renderWord("row.rename", undefined, {
							before: formatHtmlText(identity.name),
							arrow: renderWord("row.arrow"),
							after: formatHtmlText(replacement.name),
						})
					: formatHtmlText(identity.name)
				).toLowerCase()
			: null;
		return {
			registerEntry,
			identity,
			searchName,
			date: buildRowDate(registerEntry, identity.state, checkedOn),
			replacement,
			urgency: identity.end
				? resolveEntryEndUrgency(checkedOn, identity.end)
				: null,
			icon: icons.get(registerEntry.id),
			deferArtwork,
			card: buildEntryCard(registerEntry, identity.state, replacement),
		};
	});
};
