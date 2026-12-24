// Escaping underscores makes each encoded id unique. Escaping repeated hyphens
// keeps `--` available to distinguish a whole element from one of its parts.

const trailingSlashes = /\/+$/;

const domIdKept = /^[A-Za-z0-9]$/;

const domIdPart = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const DOM_ID_PART_SEPARATOR = "--";

const addressPagePath = /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

const addressParameterName = /^[A-Za-z][A-Za-z0-9_-]*$/;

const ADDRESS_PATH_UP = "..";

const buildAddressArgumentError = (
	functionName,
	argument,
	{ reason, given },
) => {
	return new Error(
		`${functionName}: ${argument} ${reason}, given ${JSON.stringify(given)}`,
	);
};

const requireAddressPagePath = (functionName, argument, path) => {
	const segments = typeof path === "string" ? path.split("/") : [];

	if (
		typeof path !== "string" ||
		!addressPagePath.test(path) ||
		segments.includes(".") ||
		segments.includes(ADDRESS_PATH_UP)
	) {
		throw buildAddressArgumentError(functionName, argument, {
			reason:
				"must be a path of file names joined by single slashes, with no ?, #, .. or leading slash",
			given: path,
		});
	}

	return path;
};

const buildRelativeAddressPath = (from, page) => {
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
};

const formatAddressQuery = (parameters) => {
	const pairs = Object.entries(parameters).map(([name, value]) => {
		if (!addressParameterName.test(name))
			throw buildAddressArgumentError("buildAddress", "parameter name", {
				reason: "must start with a letter and hold letters, figures, - and _",
				given: name,
			});

		const canWriteParameter =
			typeof value === "string" ||
			(typeof value === "number" && Number.isFinite(value));

		if (!canWriteParameter)
			throw buildAddressArgumentError("buildAddress", `parameter ${name}`, {
				reason: "must be a string or a finite number",
				given: value,
			});

		return `${name}=${encodeURIComponent(String(value))}`;
	});

	return pairs.length ? `?${pairs.join("&")}` : "";
};

export const buildDomId = (id, part = null) => {
	if (typeof id !== "string" || id === "")
		throw buildAddressArgumentError("buildDomId", "id", {
			reason: "must be a non-empty string",
			given: id,
		});
	if (part !== null && (typeof part !== "string" || !domIdPart.test(part))) {
		throw buildAddressArgumentError("buildDomId", "part", {
			reason: "must be lowercase words joined by single hyphens",
			given: part,
		});
	}

	let encodedId = "";

	for (const character of id) {
		const isSingleHyphen = character === "-" && !encodedId.endsWith("-");
		if (domIdKept.test(character) || isSingleHyphen) encodedId += character;
		else encodedId += `_${character.codePointAt(0).toString(16)}_`;
	}

	return part === null ? encodedId : encodedId + DOM_ID_PART_SEPARATOR + part;
};

export const buildAddress = ({
	page,
	from = null,
	base = null,
	params: parameters = {},
	anchor = null,
	part = null,
}) => {
	const pagePath = requireAddressPagePath("buildAddress", "page", page);

	if (base !== null && (typeof base !== "string" || base === ""))
		throw buildAddressArgumentError("buildAddress", "base", {
			reason: "must be a non-empty string or null",
			given: base,
		});

	let path;

	if (base === null) {
		const fromPath = requireAddressPagePath("buildAddress", "from", from);
		path = buildRelativeAddressPath(fromPath, pagePath);
	} else {
		path = `${base.replace(trailingSlashes, "")}/${pagePath}`;
	}
	if (anchor !== null && (typeof anchor !== "string" || anchor === ""))
		throw buildAddressArgumentError("buildAddress", "anchor", {
			reason: "must be a non-empty string or null",
			given: anchor,
		});
	if (anchor === null && part !== null)
		throw buildAddressArgumentError("buildAddress", "part", {
			reason: "needs an anchor",
			given: part,
		});

	const hash = anchor === null ? "" : `#${buildDomId(anchor, part)}`;

	return path + formatAddressQuery(parameters) + hash;
};
