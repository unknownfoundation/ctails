// Citations have a fixed order and each normalized destination is shown once.
import { resolveSourcePageAddress } from "./source-addresses.mjs";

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
	"source.cloudSunset": Object.freeze({
		cloud: { label: "masthead.cloud" },
		sunset: { label: "bar.products.cloudsunset" },
	}),
});

const buildLinkLabel = (key, word, formatHtmlText) => {
	const template = word(key);

	if (!Object.hasOwn(LABEL_FIELDS, key))
		return { label: template, labelFill: null };

	const fields = LABEL_FIELDS[key];
	const label = template.replace(fillSlot, (_match, slot) =>
		word(fields[slot].label),
	);

	return {
		label,
		labelFill: `${formatHtmlText(JSON.stringify(fields))}`,
	};
};

export const buildAnswerSourceLinks = ({
	cards = [],
	namedCards = cards.length > 1,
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

	const distinct = new Set();
	return rows.flatMap(([source, key]) => {
		if (!source) return [];
		const address = resolveSourcePageAddress(source.address);
		if (distinct.has(address)) return [];
		distinct.add(address);
		return [{ source, key, address }];
	});
};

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

export const buildSourceLinkName = ({
	source,
	key,
	word,
	escape: formatHtmlText,
}) => {
	const hasName =
		typeof source.name === "string" && Boolean(source.name.trim());
	if (!(key || hasName)) return null;

	const { label: visible, labelFill } = key
		? buildLinkLabel(key, word, formatHtmlText)
		: { label: source.name, labelFill: null };

	const name =
		key && hasName && source.name !== visible
			? `${visible} — ${source.name}`
			: visible;
	const label = `${name} ${word(NEW_TAB_LABEL)}`;

	return { visible, labelFill, label };
};
