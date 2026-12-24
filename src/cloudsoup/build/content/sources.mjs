// Keep the exported evidence addresses and the words that name them with the family renderer.
import { WEB_SEARCH_WORD_PREFIX } from "../../../shared/consts/web-search-routes.mjs";
import { readFamilyWord } from "../../../shared/build/words.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { resolveSourcePageAddress } from "../../../shared/sources/source-addresses.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import {
	buildWebSearchLink,
	buildSectionRuleKey,
} from "../../../shared/sources/web-search.mjs";
import { SUNSET_LABEL } from "../../consts/source-words.mjs";
import { readRawWord } from "./locales.mjs";

export const listEvidenceAddresses = (evidence) => {
	return evidence.flatMap((source) => [
		source.href,
		...listEvidenceAddresses(source.additionalQuotes ?? []),
	]);
};

const listRowAddresses = (row) => {
	return listEvidenceAddresses(
		row.cells.flatMap((cell) => (cell?.quote ? [cell.quote] : [])),
	);
};

export const listStatementAddresses = (statements) => {
	return listEvidenceAddresses(
		statements.flatMap((statement) => statement.quotes),
	);
};

export const listComparisonAddresses = (table) => {
	return table.rows.flatMap(listRowAddresses);
};

// Pricing shares the source order but also owns the cost address when no cost claim was drawn.
export const buildSourceList = (addresses, pricing, costId) => {
	const pages = new Set(
		addresses.map((address) => resolveSourcePageAddress(address)),
	);
	const pricingPage = pricing && resolveSourcePageAddress(pricing.text);
	if (pricingPage) pages.add(pricingPage);
	return [...pages].map((address) => {
		const isPricing = pricingPage === address;
		return {
			address,
			costId: isPricing ? costId : null,
			hrefRef: isPricing ? pricing.ref : null,
		};
	});
};

export const renderNamedSource = (
	address,
	label,
	{ name = readRawWord(label) } = {},
) => {
	const text = typeof name === "string" ? name : name?.text;
	const hasName = Boolean(text?.trim());
	const fieldReference = hasName && typeof name !== "string" ? name.ref : null;
	return renderNamedSourceLink({
		address: resolveSourcePageAddress(address),
		source: {
			address,
			label,
			name: hasName ? text : null,
			nameRef: fieldReference,
		},
		word: readRawWord,
		escape: formatHtmlText,
	});
};

// A link to `address` named by a thing of the data, `name` ({ text, ref }): its words are that field, and its accessible
// name is the same field.
export const renderSourceNamedByField = (address, name) => {
	return renderNamedSourceLink({
		address: resolveSourcePageAddress(address),
		source: { address, name: name.text, ref: name.ref, nameRef: name.ref },
		word: readRawWord,
		escape: formatHtmlText,
	});
};

export const renderSunsetSource = (address, service) => {
	return renderNamedSource(address, SUNSET_LABEL, { name: service });
};

export const readSectionWebSearchRule = (kind) =>
	readFamilyWord(`${WEB_SEARCH_WORD_PREFIX}.${buildSectionRuleKey(kind)}`);

export const buildSectionSearchLink = (
	{ kind, card, name, items, parentName },
	readSectionWord,
) => {
	const nameReference = parentName?.ref ?? name?.ref;
	if (readSectionWebSearchRule(kind) === undefined)
		return { link: null, nameRef: nameReference };
	if (!(name && card.name.text.trim()))
		return { link: null, nameRef: nameReference };

	const readHeadingText = (heading) =>
		heading.word ? readSectionWord(heading.word) : heading.text;
	const headingText = readHeadingText(name);
	if (!headingText.trim()) return { link: null, nameRef: nameReference };
	const subject = {
		type: "section",
		kind,
		service: card.name.text,
		subHeading: headingText,
		parent: parentName && readHeadingText(parentName),
		items,
	};
	return {
		link: buildWebSearchLink(
			subject,
			{ subHeading: readHeadingText(parentName ?? name) },
			readSectionWord,
		),
		nameRef: nameReference,
	};
};
