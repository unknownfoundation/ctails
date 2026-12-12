// Refuse entries at retired source roots, including empty directories and symlinks.
//   node scripts/check/source-roots.mjs [<site>] [--root=<folder>]
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { ALL_PRODUCTS } from "../build/places.mjs";
import { ALL_APPS, ROOT, report } from "./lib.mjs";

const retired = [
	"apps",
	"family",
	...ALL_APPS.map((product) => `src/${product}/src`),
];
const findings = ALL_PRODUCTS.filter(
	(product) =>
		!lstatSync(join(ROOT, "src", product), {
			throwIfNoEntry: false,
		})?.isDirectory(),
).map((product) => `src/${product}/: missing product directory`);
for (const path of retired) {
	if (lstatSync(join(ROOT, path), { throwIfNoEntry: false }))
		findings.push(`${path}/: retired source path`);
}

report("source-roots", findings, [
	[ALL_APPS.length, "product directories"],
	[retired.length, "paths"],
]);
