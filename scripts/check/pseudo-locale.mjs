// A scratch build substitutes marked locale words and checks its pages and loader parts for untranslated text and separators.
// Finds words and separators that survive replacing a site's locales. Only fresh scratch output is read.
// Runtime writes, CSS content, and code paths the substituted words do not exercise need a state runner.
//   node scripts/check/pseudo-locale.mjs [<site>] [--dry] [--root=<folder>]
import { join, relative } from "node:path";
import { ROOT, ALL_APPS, only, read, walkGenerated, report } from "./lib.mjs";
import { checkFile, realContext } from "./built.mjs";
import { withPseudoBuild } from "./pseudo-locale/build.mjs";
import { scanMarkup, validateRows } from "./pseudo-locale/scan.mjs";
import { scanPart } from "./pseudo-locale/parts.mjs";
import { plants, provePlants } from "./pseudo-locale/plants.mjs";
import { resolveParts } from "../build/parts.mjs";

const CHECK = "pseudo-locale";
const DRY = process.argv.includes("--dry");
const readList = (file) => JSON.parse(read(checkFile(CHECK, file)));
const findings = provePlants();
const counts = { sites: 0, files: 0, pages: 0, parts: 0, texts: 0 };
const used = new Set();

function inspectSite(site, allowed, built) {
	const { dist, build } = built;
	const context = realContext(site);
	if (site === "cloudforest") {
		const data = join(ROOT, "data", site);
		const pages = JSON.parse(read(join(data, "deck/pages.json")));
		const cards = JSON.parse(read(join(data, "deck/cards.json")));
		const serviceNames = new Map(
			pages.map((page) => [page.service.id, page.service.name]),
		);
		context.forest = {
			serviceNames,
			cards: new Map(cards.map((card) => [card.id, card])),
			pages: new Map(pages.map((page) => [page.id, page])),
		};
	}
	const options = { site, context, allowed, used };
	const pages = walkGenerated(join(dist, site), (name) =>
		name.endsWith(".html"),
	);
	if (!pages.length) throw new Error("no built pages");
	function record(result) {
		counts.texts += result.texts;
		findings.push(...result.findings.map((message) => `dist/${message}`));
	}
	for (const page of pages) {
		const file = relative(dist, page);
		const result = scanMarkup({ ...options, file, html: read(page) });
		if (!result.texts)
			findings.push(`dist/${file}: no text or text attributes`);
		record(result);
		counts.pages++;
	}
	if (build.parts) {
		const { out, files: declared } = resolveParts(ROOT, site, build.parts);
		const list = JSON.parse(read(join(dist, out, "parts.json"))).parts;
		const names = list.map((item) => item.name).sort();
		if (
			!names.length ||
			JSON.stringify(names) !==
				JSON.stringify(declared.map((item) => item.name).sort())
		)
			throw new Error(
				"built loader list differs from pages/config.mjs or is empty",
			);
		for (const item of list) {
			const file = join(out, item.file);
			const result = scanPart({
				...options,
				file,
				name: item.name,
				text: read(join(dist, file)),
			});
			const checkpointOnly = result.checkpointFields > 0;
			if (!result.texts && !checkpointOnly && !result.answerIds)
				findings.push(`dist/${file}: loader part holds no text`);
			record(result);
			counts.parts++;
		}
	}
}

let exceptions = 0;
try {
	const listed = readList("sites.json");
	if (
		!Array.isArray(listed) ||
		!listed.every((site) => ALL_APPS.includes(site)) ||
		listed.length !== new Set(listed).size
	)
		throw new Error("sites.json must list distinct site names from src/");
	if (only && !ALL_APPS.includes(only))
		throw new Error(`${only}: unknown site`);
	const sites = (DRY ? ALL_APPS : listed).filter(
		(site) => !only || site === only,
	);
	if (DRY && !sites.length) throw new Error("no sites to dry-run");
	const allowed = readList("allowed.json");
	validateRows(allowed, ALL_APPS);
	for (const site of sites) {
		counts.sites++;
		const rows = allowed.filter((row) => row.site === site);
		exceptions += rows.length;
		try {
			withPseudoBuild(
				{
					root: ROOT,
					site,
					onLocales: (n) => {
						counts.files += n;
					},
				},
				(built) => inspectSite(site, rows, built),
			);
			for (const row of rows)
				if (!used.has(row))
					findings.push(
						`${site}/${row.file}: unused separator exception for <${row.element}> ${row.target} "${row.mark}"`,
					);
		} catch (error) {
			findings.push(`${site}: ${error.message}`);
		}
	}
} catch (error) {
	findings.push(error.message);
}
report(CHECK, findings, [
	[plants.length, "plants", "no plants to prove the check"],
	[counts.sites, "sites", undefined, DRY ? "audited" : "held"],
	[counts.files, "locale files"],
	[counts.pages, "pages"],
	[counts.parts, "loader parts"],
	[counts.texts, "texts"],
	[exceptions, "exceptions"],
]);
