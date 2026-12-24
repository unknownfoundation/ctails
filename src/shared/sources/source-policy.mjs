// Citations have a fixed order and each normalized destination is shown once.
import {
	resolveSourcePageAddress,
	requireSourceAddress,
} from "./source-addresses.mjs";

const CARD_LABEL = "source.cloudSoup";
const PAGE_LABEL = "source.awsPage";

const fillSlot = /\{(\w+)\}/g;
const NEW_TAB_LABEL = "common.newTab";
const PROVIDER_FILL = Object.freeze({ provider: { label: "source.aws" } });
const LABEL_FIELDS = Object.freeze({
	[CARD_LABEL]: Object.freeze({
		cloud: { label: "masthead.cloud" },
		soup: { label: "bar.products.cloudsoup" },
	}),
	[PAGE_LABEL]: PROVIDER_FILL,
	"source.awsAnnouncement": PROVIDER_FILL,
	"source.lifecycleList": PROVIDER_FILL,
});

export const listAnswerSources = ({
	cards,
	namedCards,
	awsPage,
	announcement,
	migrationGuide,
}) => {
	const rows = [
		...cards.map((card) => [card, namedCards ? null : CARD_LABEL]),
		[awsPage, PAGE_LABEL],
		[announcement, "source.awsAnnouncement"],
		[migrationGuide, "source.migrationGuide"],
	];

	return listDistinctSourcePages(
		rows.filter(([source]) => source),
		([page]) => page,
	);
};

export function* listDistinctSourcePages(entries, sourceOf = (entry) => entry) {
	const distinct = new Set();

	for (const entry of entries) {
		const address = resolveSourcePageAddress(
			requireSourceAddress(sourceOf(entry).address),
		);
		if (distinct.has(address)) continue;
		distinct.add(address);
		yield entry;
	}
}

// The answer bundles carry the templates and their fill words together.
export const listAnswerSourceWordKeys = () => {
	return [
		CARD_LABEL,
		PAGE_LABEL,
		NEW_TAB_LABEL,
		...[CARD_LABEL, PAGE_LABEL].flatMap((key) =>
			Object.values(LABEL_FIELDS[key]).map((field) => field.label),
		),
	];
};

const readSourceWord = (word, key) => {
	const value = word(key);

	if (typeof value !== "string" || !value.trim())
		throw new Error(`Missing source word ${key}`);

	return value;
};

const buildLinkLabel = (key, word, formatHtmlText) => {
	const template = readSourceWord(word, key);

	if (!Object.hasOwn(LABEL_FIELDS, key))
		return { label: template, labelFill: null };

	const fields = LABEL_FIELDS[key];
	const label = template.replace(fillSlot, (_match, slot) => {
		if (!Object.hasOwn(fields, slot))
			throw new Error(`Unknown source word slot ${key}: ${slot}`);

		return readSourceWord(word, fields[slot].label);
	});

	return {
		label,
		labelFill: `${formatHtmlText(JSON.stringify(fields))}`,
	};
};

export const buildSourceLinkName = ({
	source,
	key,
	word,
	escape: formatHtmlText,
}) => {
	const { label: visible, labelFill } = key
		? buildLinkLabel(key, word, formatHtmlText)
		: { label: source.name, labelFill: null };

	if (
		typeof visible !== "string" ||
		!visible.trim() ||
		(key && !source.name?.trim())
	) {
		throw new Error(`Missing source link name for ${source.address}`);
	}

	const name =
		key && source.name !== visible ? `${visible} — ${source.name}` : visible;
	const label = `${name} ${readSourceWord(word, NEW_TAB_LABEL)}`;

	return { visible, labelFill, label };
};
