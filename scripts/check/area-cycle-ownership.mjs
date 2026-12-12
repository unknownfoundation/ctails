// The cycle of coloured area marks belongs to Cloud Soup. Refuse retired family names in tokens and styles.
// Stylesheet comments are blanked before matching so the first live occurrence keeps its source line.
//   node scripts/check/area-cycle-ownership.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { APPS, ROOT, read, rel, report, walk, walkAppCode } from "./lib.mjs";

const CYCLE_TOKEN = /(?<![\w-])--cycle-(?:[1-4]|ink)(?![\w-])/;
const findings = [];
const sharedFiles = walk(join(ROOT, "src/shared"), (name) =>
	/\.(?:json|css)$/.test(name),
);
const products = APPS.flatMap((app) =>
	walkAppCode(
		join(ROOT, "src", app),
		(name) =>
			name.endsWith(".css") ||
			name === app + ".tokens.json" ||
			name === "tokens.json",
	),
);
for (const file of [...sharedFiles, ...products]) {
	const source = read(file);
	const text = file.endsWith(".css")
		? source.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
				comment.replace(/[^\n]/g, " "),
			)
		: source;
	const index = text.split("\n").findIndex((line) => CYCLE_TOKEN.test(line));
	if (index >= 0)
		findings.push(`${rel(file)}:${index + 1}: retired family cycle token`);
}
report("area-cycle-ownership", findings, [
	[sharedFiles.length, "shared files", "no shared tokens or styles"],
	[products.length, "product files"],
]);
