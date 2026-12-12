// Render page and common keyboard actions from the map so their descriptions follow the registered bindings.
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openSourceFiles } from "../repository/source-files.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const MARK =
	"<!-- Written by scripts/generate/keyboard.mjs from src/shared/config/keyboard.json, the product keyboard map and pages.json; not edited by hand. -->";
const cell = (value) => String(value ?? "").replaceAll("|", "\\|");
const KEY_LABELS = {
	" ": "Space",
	ArrowDown: "Down Arrow",
	ArrowLeft: "Left Arrow",
	ArrowRight: "Right Arrow",
	ArrowUp: "Up Arrow",
	PageDown: "Page Down",
	PageUp: "Page Up",
};
const keysOf = (binding) =>
	binding.keys
		.map((key) =>
			key === "any" ? "any key" : "`" + (KEY_LABELS[key] ?? key) + "`",
		)
		.join(", ");
const TABLE_HEAD = ["| Keys | Where | Action | Source |", "|---|---|---|---|"];
const TITLE_CONNECTORS = new Set([
	"a",
	"an",
	"and",
	"at",
	"by",
	"for",
	"in",
	"of",
	"on",
	"or",
	"the",
	"to",
	"with",
]);
const NATIVE = [
	"- `Tab` and `Shift+Tab` move from control to control in reading order. Keyboard navigation shows the focus ring.",
	"- `Enter` follows a link or presses a button.",
	"- `Space` presses a button or changes a switch.",
];

function pageHeading(name) {
	return name
		.split(" ")
		.map((word, index) =>
			index > 0 && TITLE_CONNECTORS.has(word)
				? word
				: word.charAt(0).toUpperCase() + word.slice(1),
		)
		.join(" ");
}

function bindingRow(binding, owner) {
	return (
		"| " +
		[keysOf(binding), cell(binding.where), cell(binding.does), owner].join(
			" | ",
		) +
		" |"
	);
}

function keyboardDocOf(map, registry, family = { keys: [] }) {
	const everywhere = map.keys.filter((binding) => binding.page === undefined);
	const out = [
		MARK,
		"",
		"# Keyboard",
		"",
		map.keys.length || family.keys.length
			? "A shared dispatcher runs the product’s mapped actions after the family’s keyboard actions."
			: "These pages use the keyboard controls supplied by the browser.",
		"",
	];
	for (const [path, page] of Object.entries(registry.pages)) {
		const mapped = map.keys.filter((binding) => binding.page === path);
		const native = map.browser.filter((binding) => binding.page === path);
		if (!mapped.length && !native.length && everywhere.length) continue;
		const kinds = [
			mapped.length && "mapped actions",
			native.length && "browser controls",
		].filter(Boolean);
		const lead = kinds.length
			? "This page adds " + kinds.join(" and ") + "."
			: "The browser’s common keys apply here.";
		out.push(
			"## " + pageHeading(page.name),
			"",
			lead,
			"",
			"`" + path + "`",
			"",
		);
		if (kinds.length) {
			out.push(
				...TABLE_HEAD,
				...mapped.map((binding) => bindingRow(binding, "Product")),
				...native.map((binding) => bindingRow(binding, "Browser")),
				"",
			);
		}
	}
	out.push("## Every Page", "");
	if (family.keys.length)
		out.push(
			"The family keys work wherever their action is available.",
			"",
			...TABLE_HEAD,
			...family.keys.map((binding) => bindingRow(binding, "Family")),
			"",
		);
	if (everywhere.length) {
		out.push(
			"Mapped actions on every page use these keys.",
			"",
			...TABLE_HEAD,
			...everywhere.map((binding) => bindingRow(binding, "Product")),
			"",
		);
	}
	for (const note of map.notes ?? []) out.push(note, "");
	out.push("Native controls work on every page.", "", ...NATIVE, "");
	return out.join("\n");
}

function keyboardDoc(site) {
	const app = join(ROOT, "src", site);
	const map = join(app, "config", "keyboard.json");
	const registry = join(app, "pages.json");
	if (
		!openSourceFiles(ROOT).hasPath(map) ||
		!openSourceFiles(ROOT).hasPath(registry)
	)
		return null;
	return keyboardDocOf(
		JSON.parse(openSourceFiles(ROOT).readFile(map, "utf8")),
		JSON.parse(openSourceFiles(ROOT).readFile(registry, "utf8")),
		JSON.parse(
			openSourceFiles(ROOT).readFile(
				join(ROOT, "src/shared/config/keyboard.json"),
				"utf8",
			),
		),
	);
}

export { keyboardDoc, keyboardDocOf, pageHeading };
