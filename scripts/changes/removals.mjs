// The list of allowed removals: what leaves the sites, a numbered item to a line of a markdown table, `| <number> | <what
// goes> | <site> |`; and the judging of a removed row of the journal by it. The site of an item is written `all`, a short name
// (`Soup`), a name with its Cloud (`Cloud Soup`) or the folder's name, in any case, and is read as `all` or the folder's
// name; any other form is refused by its name. Nothing runs when loaded.

const ITEM_LINE = /^\|\s*(\d+)\s*\|(.+)\|([^|]+)\|\s*$/;
const ALL_SITES = "all";
const SITE_PREFIX = "cloud";
const SPELLING_NOISE = /[\s_-]+/g;

export class RemovalsError extends Error {
	constructor(message, options) {
		super(message, options);
		this.name = "RemovalsError";
	}
}

// the site a written form means: `all`, or the folder name of the site it spells; null for any other form
function readSite(written, sites) {
	const spelled = written.toLowerCase().replace(SPELLING_NOISE, "");
	if (spelled === ALL_SITES) return ALL_SITES;
	return (
		sites.find(
			(site) => site === spelled || site === `${SITE_PREFIX}${spelled}`,
		) ?? null
	);
}

// The items of a text's table, in its order; `sites` are the folder names of the sites a site may be written as. A text
// with no item, an item's number twice, or a site that is none of the forms is refused.
export function parseRemovals(text, { sites }) {
	const items = [];
	for (const line of text.split("\n")) {
		const match = line.match(ITEM_LINE);
		if (!match) continue;
		const [, number, what, written] = match;
		const site = readSite(written.trim(), sites);
		if (site === null)
			throw new RemovalsError(
				`item ${number}: the site "${written.trim()}" is neither ${ALL_SITES} nor one of ${sites.join(", ")} (written short, with Cloud, or as the folder's name)`,
			);
		items.push({ number: Number(number), what: what.trim(), site });
	}
	if (items.length === 0)
		throw new RemovalsError(
			"the list of allowed removals holds no item: no line of the form | <number> | <what goes> | <site> |",
		);
	const seen = new Set();
	for (const { number } of items) {
		if (seen.has(number))
			throw new RemovalsError(
				`the list of allowed removals holds the number ${number} twice`,
			);
		seen.add(number);
	}
	return items;
}

// A removed row judged: `{ allowed: true, item }`, or `{ allowed: false, reason }`; a row of another kind is not judged (null).
export function judgeRemoval(row, items) {
	if (row.kind !== "removed") return null;
	if (row.removal === null)
		return {
			allowed: false,
			reason: "the row names no item of the list of allowed removals",
		};
	const item = items.find((candidate) => candidate.number === row.removal);
	if (!item)
		return {
			allowed: false,
			reason: `item ${row.removal} is not on the list of allowed removals`,
		};
	if (item.site !== ALL_SITES && item.site !== row.site)
		return {
			allowed: false,
			reason: `item ${row.removal} is of ${item.site}, not of ${row.site}`,
		};
	return { allowed: true, item };
}
