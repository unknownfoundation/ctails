// Keep the exported evidence addresses and the words that name them with the family renderer.
import { renderNamedSourceLink } from "../../shared/sources/source-links.mjs";
import { resolveSourcePageAddress } from "../../shared/sources/source-addresses.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { readRawWord } from "./locales.mjs";

const SUNSET_LABEL = "source.cloudSunset";
const SUNSET_WORDS = Object.freeze({
	cloud: { label: "masthead.cloud" },
	sunset: { label: "bar.products.cloudsunset" },
});

export function listEvidenceAddresses(evidence) {
	return evidence.flatMap((source) => [
		source.href,
		...listEvidenceAddresses(source.additionalQuotes ?? []),
	]);
}

export function listStatementAddresses(statements) {
	return listEvidenceAddresses(
		statements.flatMap((statement) => statement.quotes),
	);
}

function listRowAddresses(row) {
	return listEvidenceAddresses(
		row.cells.flatMap((cell) => (cell?.quote ? [cell.quote] : [])),
	);
}

export function listComparisonAddresses(table) {
	return table.rows.flatMap(listRowAddresses);
}

// The address of the page most of the facts stand on; a fragment names a place in a page, not another page. A tie
// goes to the page that comes first in the data, and the address given is the first one recorded for that page.
export function findMainAddress(addresses) {
	const counts = new Map();
	for (const address of addresses)
		counts.set(
			resolveSourcePageAddress(address),
			(counts.get(resolveSourcePageAddress(address)) ?? 0) + 1,
		);
	let main = null;
	for (const [page, count] of counts)
		if (main === null || count > counts.get(main)) main = page;
	return main === null
		? null
		: addresses.find((address) => resolveSourcePageAddress(address) === main);
}

// The pages the addresses stand on, each once and in the order the first of its addresses comes; the address given for
// a page is the first one recorded for it.
export function listSourcePagesInOrder(addresses) {
	const pages = new Map();
	for (const address of addresses)
		if (!pages.has(resolveSourcePageAddress(address)))
			pages.set(resolveSourcePageAddress(address), address);
	return [...pages.values()];
}

// Pricing shares the source order but also owns the cost address when no cost claim was drawn.
export function prepareSourceList(addresses, pricing, costId) {
	const pages = listSourcePagesInOrder(
		pricing ? [...addresses, pricing.text] : addresses,
	);
	if (!pages.length) return [];
	const pricingPage = pricing && resolveSourcePageAddress(pricing.text);
	return pages.map((address) => {
		const isPricing = pricingPage === resolveSourcePageAddress(address);
		return {
			address,
			costId: isPricing ? costId : null,
			hrefRef: isPricing ? pricing.ref : null,
		};
	});
}

export function renderNamedSource(
	address,
	label,
	{ name = readRawWord(label), hrefRef } = {},
) {
	const text = typeof name === "string" ? name : name.text;
	const ref = typeof name === "string" ? null : name.ref;
	const link = renderNamedSourceLink({
		source: { address, label, name: text, nameRef: ref },
		word: readRawWord,
		escape: formatHtmlText,
	});
	const marked = markNameField(link, ref);
	return hrefRef
		? marked.replace("<a ", `<a data-href-field="${formatHtmlText(hrefRef)}" `)
		: marked;
}

// A link to `address` named by a thing of the data, `name` ({ text, ref }): its words are that field, and its accessible
// name is the same field.
export function renderSourceNamedByField(address, name) {
	const link = renderNamedSourceLink({
		source: { address, name: name.text, ref: name.ref },
		word: readRawWord,
		escape: formatHtmlText,
	});
	return markNameField(link, name.ref);
}

export function renderSunsetSource(address, service) {
	const label = readRawWord(SUNSET_LABEL).replace(/\{(\w+)\}/g, (_, slot) => {
		if (!Object.hasOwn(SUNSET_WORDS, slot))
			throw new Error(`Unknown word slot ${SUNSET_LABEL}.${slot}`);
		return readRawWord(SUNSET_WORDS[slot].label);
	});
	const source = {
		address,
		label: SUNSET_LABEL,
		name: service.text,
		nameRef: service.ref,
	};
	const markup = renderNamedSourceLink({
		source,
		word: (key) => (key === SUNSET_LABEL ? label : readRawWord(key)),
		escape: formatHtmlText,
	});
	const fill = formatHtmlText(JSON.stringify(SUNSET_WORDS));
	return markNameField(markup, service.ref).replace(
		`data-label="${SUNSET_LABEL}"`,
		`data-label="${SUNSET_LABEL}" data-label-fill="${fill}"`,
	);
}

// The source component owns the link. The app identifies the field supplying its accessible name.
function markNameField(markup, ref) {
	return ref && !markup.includes(' data-field-aria="')
		? markup.replaceAll(
				"<a class=",
				`<a data-field-aria="${formatHtmlText(ref)}" class=`,
			)
		: markup;
}
