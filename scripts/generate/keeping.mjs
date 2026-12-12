// Render browser keys and their owners from the family registry so the reference follows the stored formats.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openSourceFiles } from "../repository/source-files.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DOC = "docs/family/keeping.md";
const REGISTRY = "src/shared/storage-keys.json";
const require = createRequire(import.meta.url);
const code = (value) => "`" + value + "`";

function table(heading, rows) {
	const row = (cells) =>
		"| " +
		cells.map((cell) => String(cell).replaceAll("|", "\\|")).join(" | ") +
		" |";
	return [row(heading), row(heading.map(() => "---")), ...rows.map(row)].join(
		"\n",
	);
}

function replaceTable(text, name, body) {
	const start = "<!-- " + name + " from " + REGISTRY + " -->";
	const end = "<!-- End " + name + " -->";
	const [before, marked, ...extra] = text.split(start);
	const after = marked?.split(end);
	if (extra.length || after?.length !== 2 || before.includes(end)) {
		throw new Error(DOC + ": expected one marked " + name + " table");
	}
	return before + start + "\n\n" + body + "\n\n" + end + after[1];
}

function readStorageFormat(format) {
	if (format === null || typeof format !== "object") return format ?? "—";
	const { file, export: name } = format;
	const version = require(openSourceFiles(ROOT).locate(file))[name];
	if (!Number.isSafeInteger(version) || version < 1)
		throw new Error(
			`${REGISTRY}: ${file} does not export a positive format version as ${name}`,
		);
	return version;
}

function keepingDoc() {
	const registry = JSON.parse(
		openSourceFiles(ROOT).readFile(join(ROOT, REGISTRY), "utf8"),
	);
	const keys = table(
		["Key", "Product", "Holds", "Written When", "Version"],
		registry.keys.map((key) => [
			code(key.key),
			key.product,
			key.holds,
			key.written,
			readStorageFormat(key.format),
		]),
	);
	const owners = table(
		["Owner", "Scope", "Keys", "Actions"],
		registry.managers.map((owner) => [
			owner.manager,
			owner.owner.split(" (")[0],
			registry.keys
				.filter((key) => key.manager === owner.manager)
				.map((key) => code(key.key))
				.join(", "),
			owner.can,
		]),
	);
	const doc = readFileSync(join(ROOT, DOC), "utf8");
	return [DOC, replaceTable(replaceTable(doc, "Keys", keys), "Owners", owners)];
}

export { keepingDoc };
