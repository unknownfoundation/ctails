// The duplicate detector identifies fragments by source ranges; a held clone must survive by content, not by line.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { relative, isAbsolute } from "node:path";
import { tokenizer } from "acorn";

const UNNEEDED_TOKENS = new Set([";", "(", ")"]);
const CLOSING_TOKENS = new Set(["}", ")", "]"]);

const readSource = (file) => readFileSync(file, "utf8");

const readFileTokens = (source) => {
	const tokens = Array.from(
		tokenizer(source, { ecmaVersion: "latest", locations: true }),
	);

	return tokens.filter(
		(token, index) =>
			!(
				UNNEEDED_TOKENS.has(token.type.label) ||
				(token.type.label === "," &&
					CLOSING_TOKENS.has(tokens[index + 1]?.type.label))
			),
	);
};

const isBeforeBoundary = (location, boundary) => {
	return (
		location.line < boundary.line ||
		(location.line === boundary.line && location.column <= boundary.column - 1)
	);
};

const isAfterBoundary = (location, boundary) => {
	return (
		location.line > boundary.line ||
		(location.line === boundary.line && location.column >= boundary.column - 1)
	);
};

const readFragment = (root, file, { cache, readText }) => {
	const path = relative(root, file.name);

	if (isAbsolute(path) || path.startsWith("../") || !path)
		throw new Error("Duplicate report names a file outside the repository");
	if (!cache.has(path)) cache.set(path, readFileTokens(readText(file.name)));

	const tokens = cache
		.get(path)
		.filter(
			(token) =>
				isAfterBoundary(token.loc.end, file.startLoc) &&
				isBeforeBoundary(token.loc.start, file.endLoc),
		);

	if (!tokens.length)
		throw new Error("Duplicate report names an empty fragment: " + path);

	const normalizedTokens = tokens.map(
		(token) => token.type.label + ":" + JSON.stringify(token.value),
	);

	return [
		path,
		createHash("sha256").update(JSON.stringify(normalizedTokens)).digest("hex"),
	];
};

export const readCloneIdentities = (
	root,
	duplicates,
	readText = readSource,
) => {
	const source = { cache: new Map(), readText };

	return duplicates.map((clone) =>
		[
			readFragment(root, clone.firstFile, source),
			readFragment(root, clone.secondFile, source),
		]
			.sort((first, second) =>
				JSON.stringify(first).localeCompare(JSON.stringify(second)),
			)
			.flat(),
	);
};

export const checkCloneIdentities = (held, observed) => {
	const counts = new Map();

	for (const identity of observed) {
		const key = JSON.stringify(identity);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}

	const findings = [];

	for (const [identity, reason] of held) {
		if (!(Array.isArray(identity) && reason))
			throw new Error("Invalid held clone identity");
		const key = JSON.stringify(identity);
		const count = counts.get(key) ?? 0;
		if (!count)
			findings.push("held duplicate absent: " + key + "; lower the baseline");
		else if (count === 1) counts.delete(key);
		else counts.set(key, count - 1);
	}
	for (const key of counts.keys()) findings.push("new duplicate: " + key);

	return findings;
};
