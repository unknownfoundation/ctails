// A check entry declares how its command can be called.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { calculateTextOrder } from "./calculate-text-order.mjs";
import { listCommandUsages, readOpeningComment } from "./command-metadata.mjs";

const isCheckCandidate = (
	{ name, group, regular },
	{ aggregate, extension, independent = [] },
) =>
	regular &&
	name.endsWith(extension) &&
	!independent.includes(name) &&
	!(name === aggregate && (!group || group + extension === aggregate));

function* readEntryValues(root, settings) {
	const entries = readdirSync(root, { withFileTypes: true });
	for (const group of [
		"",
		...entries
			.filter((entry) => entry.isDirectory())
			.map((entry) => entry.name),
	]) {
		const folder = group
			? readdirSync(join(root, group), { withFileTypes: true })
			: entries;
		for (const entry of folder) {
			const identity = { name: entry.name, group, regular: entry.isFile() };
			if (!isCheckCandidate(identity, settings)) continue;
			const file = group ? join(group, entry.name) : entry.name;
			const address = join(root, file);
			yield {
				...identity,
				file,
				address,
				source: readFileSync(address, "utf8"),
			};
		}
	}
}

export const collectCheckEntries = (entries, settings) => {
	const checks = [];
	const names = new Set();
	for (const entry of entries) {
		if (!isCheckCandidate(entry, settings)) continue;
		const { file, group, address, source } = entry;
		const header = readOpeningComment(source, address);
		const usages = listCommandUsages(header);
		if (!usages.length) continue;

		const name = entry.name.slice(0, -settings.extension.length);
		if (names.has(name)) throw new Error("duplicate check command " + name);
		names.add(name);
		checks.push({ name, file, group, address, header, usages });
	}
	return checks.sort((first, second) =>
		calculateTextOrder(first.name, second.name),
	);
};

export const listCheckEntries = (folder, settings) => {
	const root = folder instanceof URL ? fileURLToPath(folder) : folder;
	return collectCheckEntries(readEntryValues(root, settings), settings);
};
