// Built meta elements carry no AWS, Amazon or service names. The release rule covers every meta attribute.
// Names come from the reference cards and retirement register. The markup reader skips comments and script text.
//   node scripts/check/metadata.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import {
	pathExists,
	APPS,
	ROOT,
	only,
	read,
	rel,
	report,
	walk,
} from "./lib.mjs";
import { parse, walk as elements } from "./html.mjs";

const json = (path) => JSON.parse(read(path));
const words = (text) =>
	text
		.normalize("NFKC")
		.toLowerCase()
		.match(/[\p{L}\p{N}]+/gu)
		?.join(" ") ?? "";

const soupCards = walk(join(ROOT, "data/cloudsoup/cards"), (name) =>
	name.endsWith(".json"),
);
const sunsetData = join(ROOT, "data/cloudsunset/register");
const sunsetRecords = ["entries.json", "renames.json", "versions.json"]
	.map((name) => join(sunsetData, name))
	.filter(pathExists);
const serviceNames = [
	...soupCards.flatMap((file) =>
		json(file).flatMap((card) => [
			card.name.text,
			card.shortName?.text,
			...(card.formerNames?.map((name) => name.text) ?? []),
		]),
	),
	...sunsetRecords.flatMap((file) =>
		json(file).flatMap(({ record }) => [
			record.name,
			record.old_name,
			record.new_name,
		]),
	),
].filter(Boolean);
const marks = new Map();
for (const name of [...serviceNames, "AWS", "Amazon"]) {
	const bare = name.replace(/^(?:Amazon|AWS)\s+/i, "");
	for (const variant of [name, bare]) {
		const normalized = words(variant);
		if (normalized) marks.set(normalized, variant);
	}
}
const alternatives = [...marks.keys()].sort(
	(first, second) => second.length - first.length,
);
const mark = new RegExp("(?:^| )(" + alternatives.join("|") + ")(?= |$)");

const findings = [];
let pagesRead = 0;
let tagsRead = 0;

function checkPages(pages) {
	pagesRead += pages.length;
	for (const file of pages) {
		for (const node of elements(parse(read(file)))) {
			if (node.name !== "meta") continue;
			tagsRead++;
			for (const [name, value] of Object.entries(node.attributes)) {
				const match = mark.exec(words(value)) ?? mark.exec(words(name));
				if (!match) continue;
				findings.push(
					`${rel(file)}:${node.line}: <meta> ${name} contains ${marks.get(match[1])}`,
				);
				break;
			}
		}
	}
}

const pagesOf = (folder) => walk(folder, (name) => name.endsWith(".html"));
for (const site of APPS) {
	const pages = pagesOf(join(ROOT, "dist", site));
	if (
		!pages.length &&
		(only || pathExists(join(ROOT, "src", site, "pages/config.mjs")))
	)
		findings.push(`${site}: no built page`);
	checkPages(pages);
}
if (!only && pathExists(join(ROOT, "dist/index.html")))
	checkPages([join(ROOT, "dist/index.html")]);
if (!serviceNames.length)
	findings.push("no service names in the converted catalogue");
report("metadata", findings, [
	[pagesRead, "built pages", "build the sites first"],
	[tagsRead, "meta tags", "no meta elements in the built pages"],
]);
