// Each held page’s first load fits the site’s byte budget excluding fonts. Each declared loader part fits the default budget.
// Weigh each built HTML file and its local, first-load resources, counting shared dependencies once per page.
//   node scripts/check/weight.mjs [<site>] [--root=<folder>]
// Includes stylesheets' imports and url() resources. Fonts, lazy images and resources requested later by script are excluded.
// Weigh each declared loader part separately against the default budget. Site exceptions apply to first loads only.
import { readPageSettings } from "../build/places.mjs";
import { statSync } from "node:fs";
import { join } from "node:path";
import {
	pathExists,
	APPS,
	ALL_APPS,
	ROOT,
	read,
	rel,
	report,
	walk,
} from "./lib.mjs";
import { firstLoad } from "../lib/first-load.mjs";
import {
	readWeightBudgets,
	resolveParts,
	weighFirstLoads,
	weighPart,
} from "../build/parts.mjs";

const findings = [];
const config = join(ROOT, "scripts/check/weight/sites.json");
const listed = pathExists(config) ? JSON.parse(read(config)) : [];
if (!Array.isArray(listed) || !listed.length)
	findings.push("sites.json must list at least one held site");
const held = new Set();
for (const site of Array.isArray(listed) ? listed : []) {
	if (held.has(site)) findings.push(site + ": held site is listed twice");
	if (!ALL_APPS.includes(site)) findings.push(site + ": held site is missing");
	held.add(site);
}
const budgets = readWeightBudgets(ROOT);
let pagesRead = 0,
	heldPages = 0,
	partsRead = 0;

for (const site of APPS) {
	const dist = join(ROOT, "dist");
	const dependencies = new Map();
	const pages = walk(join(dist, site), (name) => name.endsWith(".html"));
	pagesRead += pages.length;
	if (held.has(site)) heldPages += pages.length;
	const manifest = join(ROOT, "src", site, "pages/config.mjs");
	const parts =
		pathExists(manifest) &&
		resolveParts(ROOT, site, readPageSettings(manifest, ROOT).parts);
	if (held.has(site) && parts) {
		for (const { name } of parts.files) {
			const file = join(dist, parts.out, name + ".js");
			if (!pathExists(file) || !statSync(file).isFile())
				findings.push("missing loader part " + rel(file));
			else {
				partsRead++;
				const bytes = statSync(file).size;
				findings.push(...weighPart(rel(file), bytes, budgets));
			}
		}
	}
	let largest = 0,
		largestPage;
	for (const page of pages) {
		const { missing, bytes } = firstLoad(page, {
			dist,
			dependencies,
			includeLazyImages: false,
		});
		for (const file of missing) {
			const message = rel(page) + ": missing local resource " + rel(file);
			if (held.has(site)) findings.push(message);
			else console.log("weight: " + message);
		}
		if (!largestPage || bytes > largest) {
			largest = bytes;
			largestPage = rel(page);
		}
		if (held.has(site))
			findings.push(
				...weighFirstLoads([{ page: rel(page), bytes }], site, budgets),
			);
	}
	if (!pages.length && held.has(site)) findings.push(site + ": no built pages");
	else if (!pages.length) console.log(`weight: ${site}: 0 pages`);
	else
		console.log(
			`weight: ${site}: ${pages.length} pages, largest ${largest} bytes, ${largestPage}`,
		);
	if (Object.hasOwn(budgets.sites, site)) {
		const { bytes, reason } = budgets.sites[site];
		console.log(`weight: ${site}: first-load budget ${bytes} bytes. ${reason}`);
	}
}
report("weight", findings, [
	[pagesRead, "built pages", "build the sites first"],
	[heldPages, "held pages"],
	[partsRead, "held loader parts"],
]);
