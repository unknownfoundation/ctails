// The one place an address and an element's id are made from the data's ids: a page's address (its path, its parameters,
// its anchor) and the DOM id of a thing. The data's ids hold `/`, `:` and `#`; a DOM id holds ASCII letters, figures,
// `-` and `_` alone, is the same for the same id on every call, and is never the same for two ids. Written in the
// dual-use form: it imports nothing and runs nothing when loaded, so a page's script (joined by scripts/build/js.mjs)
// and a test (as a module) take the same file.
//
// A DOM id keeps a letter, a figure and a single hyphen as they stand and writes every other character, a second
// hyphen of a run among them, as `_`, its code in lowercase hexadecimal, `_` (`/` is `_2f_`, `:` is `_3a_`, `#` is
// `_23_`, `_` is `_5f_`). A `_` of the result therefore always opens such a code, and no two ids share a result. The
// result holds no `--` of its own: `--` is the page's separator between an id and a part (`<id>--name`), so an id made
// with a part never equals an id made without one. A letter's case is kept.
//
// An address is the page's path under the built root, `?` and the parameters, `#` and the anchor. Where the site's
// address is empty the path is relative to the page the link stands on; where the caller gives a base it is the base
// and the path. The anchor is a data id written as the DOM id its target carries.

const DOM_ID_KEPT = /^[A-Za-z0-9]$/;
const DOM_ID_PART = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DOM_ID_PART_SEPARATOR = "--";
const ADDRESS_PAGE_PATH = /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;
const ADDRESS_PARAMETER_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;
const ADDRESS_PATH_UP = "..";

// the Error of a refusal: it names the argument and shows what it was given
function refuseAddressArgument(functionName, argument, reason, given) {
	return new Error(
		`${functionName}: ${argument} ${reason}, given ${JSON.stringify(given)}`,
	);
}

export function makeDomId(id, part = null) {
	if (typeof id !== "string" || id === "")
		throw refuseAddressArgument(
			"makeDomId",
			"id",
			"must be a non-empty string",
			id,
		);
	if (part !== null && (typeof part !== "string" || !DOM_ID_PART.test(part))) {
		throw refuseAddressArgument(
			"makeDomId",
			"part",
			"must be lowercase words joined by single hyphens",
			part,
		);
	}
	let encodedId = "";
	for (const character of id) {
		const isSingleHyphen = character === "-" && !encodedId.endsWith("-");
		if (DOM_ID_KEPT.test(character) || isSingleHyphen) encodedId += character;
		else encodedId += `_${character.codePointAt(0).toString(16)}_`;
	}
	return part === null ? encodedId : encodedId + DOM_ID_PART_SEPARATOR + part;
}

function requireAddressPagePath(functionName, argument, path) {
	const segments = typeof path === "string" ? path.split("/") : [];
	if (
		typeof path !== "string" ||
		!ADDRESS_PAGE_PATH.test(path) ||
		segments.includes(".") ||
		segments.includes(ADDRESS_PATH_UP)
	) {
		throw refuseAddressArgument(
			functionName,
			argument,
			"must be a path of file names joined by single slashes, with no ?, #, .. or leading slash",
			path,
		);
	}
	return path;
}

// the way from the page a link stands on to the page it names, both paths under the same root
function buildRelativeAddressPath(from, page) {
	const fromFolders = from.split("/").slice(0, -1);
	const pageSegments = page.split("/");
	let shared = 0;
	while (
		shared < fromFolders.length &&
		shared < pageSegments.length - 1 &&
		fromFolders[shared] === pageSegments[shared]
	)
		shared++;
	const up = fromFolders.slice(shared).map(() => ADDRESS_PATH_UP);
	return [...up, ...pageSegments.slice(shared)].join("/");
}

function writeAddressQuery(params) {
	const pairs = Object.entries(params).map(([name, value]) => {
		if (!ADDRESS_PARAMETER_NAME.test(name))
			throw refuseAddressArgument(
				"buildAddress",
				"parameter name",
				"must start with a letter and hold letters, figures, - and _",
				name,
			);
		const canWriteParameter =
			typeof value === "string" ||
			(typeof value === "number" && Number.isFinite(value));
		if (!canWriteParameter)
			throw refuseAddressArgument(
				"buildAddress",
				`parameter ${name}`,
				"must be a string or a finite number",
				value,
			);
		return `${name}=${encodeURIComponent(String(value))}`;
	});
	return pairs.length ? `?${pairs.join("&")}` : "";
}

// page: the page's path under the built root (`cloudsoup/storage/index.html`); from: the path of the page the link
// stands on, needed where there is no base; base: where the site is published, or null; params: the address's
// parameters, in the order they are written; anchor: a data id, with part, the part of its DOM id, where a part is meant
export function buildAddress({
	page,
	from = null,
	base = null,
	params = {},
	anchor = null,
	part = null,
}) {
	const pagePath = requireAddressPagePath("buildAddress", "page", page);
	if (base !== null && (typeof base !== "string" || base === ""))
		throw refuseAddressArgument(
			"buildAddress",
			"base",
			"must be a non-empty string or null",
			base,
		);
	let path;
	if (base === null) {
		const fromPath = requireAddressPagePath("buildAddress", "from", from);
		path = buildRelativeAddressPath(fromPath, pagePath);
	} else {
		path = `${base.replace(/\/+$/, "")}/${pagePath}`;
	}
	if (anchor !== null && (typeof anchor !== "string" || anchor === ""))
		throw refuseAddressArgument(
			"buildAddress",
			"anchor",
			"must be a non-empty string or null",
			anchor,
		);
	if (anchor === null && part !== null)
		throw refuseAddressArgument(
			"buildAddress",
			"part",
			"needs an anchor",
			part,
		);
	const hash = anchor === null ? "" : `#${makeDomId(anchor, part)}`;
	return path + writeAddressQuery(params) + hash;
}
