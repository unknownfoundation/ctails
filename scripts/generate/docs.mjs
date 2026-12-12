// Render site, family and repository references from their registries. Soup also supplies its frame sample.
//   node scripts/generate/docs.mjs <all|product|family|repository>
import {
	readFileSync,
	writeFileSync,
	existsSync,
	mkdirSync,
	realpathSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openSourceFiles } from "../repository/source-files.mjs";
import { rulesDocs } from "./rules.mjs";
import { keyboardDoc, pageHeading } from "./keyboard.mjs";
import { keepingDoc } from "./keeping.mjs";
import { readApps } from "../build/places.mjs";

// the pages the press sweep visits, as the press runner takes them: the site's sample, or every page of its registry;
// a sample page the registry does not hold stops the doc as it stops the run
const sweptPages = (site, reg) => {
	const f = join(ROOT, "tests", "presses", `${site}.sweep.json`);
	if (!existsSync(f)) return Object.keys(reg.pages);
	const sample = JSON.parse(readFileSync(f, "utf8"));
	const stray = sample.filter((p) => !(p in reg.pages));
	if (stray.length)
		throw new Error(
			`tests/presses/${site}.sweep.json names pages its registry does not hold: ${stray.join(", ")}`,
		);
	return sample;
};

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FAMILY = "family";
const MARK = (source) =>
	`<!-- Written by scripts/generate/docs.mjs from ${source}; not edited by hand. -->`;
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|");

// a page's states in the order of their addresses, the plain address first
const byAddress = (a, b) => (a.state || "").localeCompare(b.state || "");

// Fixed dates select executable fixtures. The guide describes the supported calendar argument.
const publicAddress = (address) =>
	address.replace(
		/([?&](?:at|walk)=)\d{4}-\d{2}(?=(&|$))/g,
		"$1<year>-<month>",
	);
const addressOf = (page, state) => page + publicAddress(state || "");
const parameterRows = (params) => [
	"| Parameter | Opens |",
	"|---|---|",
	...Object.entries(params)
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, value]) => `| \`${key}\` | ${cell(value)} |`),
	"",
];

const fragment = (description) =>
	description?.replace(
		/\b(?:ov|term)-<[^>]+>/g,
		(pattern) => "`" + pattern + "`",
	);

function pageStates(out, path, page, states) {
	out.push(
		`## ${pageHeading(page.name)}`,
		"",
		page.is.replace("config/site.json", "`config/site.json`"),
		"",
		`\`${path}\``,
		"",
	);
	if (page.hash) out.push(`The fragment opens ${fragment(page.hash)}.`, "");
	if (Object.keys(page.params || {}).length)
		out.push(...parameterRows(page.params));
	const dateDial = states.filter((state) => state.dateDial);
	out.push(
		"| Address Suffix | Shows | Plays |",
		"|---|---|---|",
		...states
			.filter((state) => !state.dateDial)
			.map(
				(state) =>
					`| \`${publicAddress(state.state) || "(plain)"}\` | ${cell(state.shows)} | ${cell(state.plays)} |`,
			),
	);
	if (dateDial.length) {
		out.push(
			"| `?at=<year>-<month>` | The register on the first day of the selected month, with Back available. | |",
			"",
			"Use the registered month for the past version-deadline view, the Ended view or the dimmed first period.",
			"",
			...dateDial.map((state) => `- **${state.dateDial}.** ${state.shows}`),
		);
	}
	out.push("");
}

// Group Soup pages by their registered description, fragment and parameters. The rows retain every address.
function soupStates(out, registry) {
	const groups = new Map();
	for (const [path, page] of Object.entries(registry.pages)) {
		const kind = JSON.stringify([page.is, page.hash, page.params]);
		const group = groups.get(kind) ?? [];
		group.push([path, page]);
		groups.set(kind, group);
	}
	for (const group of groups.values()) {
		const [firstPath, firstPage] = group[0];
		if (group.length === 1) {
			pageStates(
				out,
				firstPath,
				firstPage,
				registry.states
					.filter((state) => state.page === firstPath)
					.sort(byAddress),
			);
			continue;
		}
		const headings = {
			"a group (ov-<group>)": "Area Overviews",
			"a panel, a section or a part of the card": "Service Cards by Panel",
			"a heading within the card": "Service Cards by Heading",
		};
		const heading = headings[firstPage.hash] ?? firstPage.name;
		out.push(`## ${heading}`, "", firstPage.is, "");
		if (firstPage.hash)
			out.push(`The fragment opens ${fragment(firstPage.hash)}.`, "");
		if (Object.keys(firstPage.params || {}).length)
			out.push(...parameterRows(firstPage.params));
		out.push(
			"Append the state suffix to the page path to open a specific state.",
			"",
			"| Page | Path | State Suffix | Shows | Plays |",
			"|---|---|---|---|---|",
		);
		for (const [path, page] of group) {
			for (const state of registry.states
				.filter((state) => state.page === path)
				.sort(byAddress)) {
				const suffix = (state.state || "")
					.split(/(?=#)/)
					.filter(Boolean)
					.map((value) => "`" + value + "`")
					.join(" ");
				out.push(
					`| ${cell(page.name)} | \`${path}\` | ${suffix || "—"} | ${cell(state.shows)} | ${cell(state.plays)} |`,
				);
			}
		}
		out.push("");
	}
}

function statesDoc(site, registry) {
	const out = [
		MARK("pages.json"),
		"",
		"# States",
		"",
		"Open a registered address to select a page state. The [frame cases](cases.md#frames) show which addresses the default frame comparison opens.",
		"",
	];
	if (site === "cloudsunset") {
		out.push(
			"The date dial accepts a month as `<year>-<month>`. The [page registry](../../src/cloudsunset/pages.json) holds the exact fixture months.",
			"",
		);
	}
	if (site === "cloudsoup") {
		soupStates(out, registry);
	} else {
		for (const [path, page] of Object.entries(registry.pages)) {
			pageStates(
				out,
				path,
				page,
				registry.states.filter((state) => state.page === path).sort(byAddress),
			);
		}
	}
	return out.join("\n");
}

function assetsDoc(registry) {
	const out = [
		MARK("assets/assets.json"),
		"",
		"# Assets",
		"",
		"Find an asset by its name in the registry. The licence column gives its credit terms. Shared service artwork follows the [service icon guidance](../family/icons.md).",
		"",
		"| Asset | Description | Used By | Licence |",
		"|---|---|---|---|",
	];
	const defaultLicence =
		registry.licence.match(/^CC BY-SA 4\.0/)?.[0] ?? registry.licence;
	for (const [file, row] of Object.entries(registry.files).sort(([a], [b]) =>
		a.localeCompare(b),
	)) {
		const users = (row.usedBy || []).map((user) => `\`${user}\``).join(", ");
		const gameIcons =
			registry.licence.includes("game-icons.net") &&
			row.is.includes("cards' creatures");
		const licence =
			row.licence ??
			(gameIcons
				? defaultLicence + " and CC BY 3.0 for the creatures"
				: defaultLicence);
		out.push(`| \`${file}\` | ${cell(row.is)} | ${users} | ${cell(licence)} |`);
	}
	return out.join("\n") + "\n";
}

const scenes = (test, site) => {
	const f = join(ROOT, "tests", test, `${site}.json`);
	return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : [];
};
const sceneRows = (list, moments) =>
	list.map((scene) => {
		const steps =
			scene.steps
				.map(({ instruction }) => {
					if (typeof instruction !== "string" || !instruction.trim())
						throw new Error(
							`scene "${scene.name}": action needs an instruction`,
						);
					return instruction;
				})
				.join(" ") || "—";
		return `| ${cell(scene.name)} | \`${addressOf(scene.page, scene.state)}\` | ${cell(steps)} |${moments ? ` ${(scene.at || []).join(", ") || "Runner defaults"} |` : ""}`;
	});

function casesDoc(site, reg, frameCoverage) {
	const sources = [
		"pages.json",
		...["presses", "motion"].map((t) => `tests/${t}/${site}.json`),
		`tests/presses/${site}.sweep.json`,
	].filter((f) => f === "pages.json" || existsSync(join(ROOT, f)));
	if (frameCoverage) sources.push(`data/${site}/`);
	const out = [
		MARK(sources.join(", ")),
		"",
		"# Cases",
		"",
		"Use this guide to find the pages included in the frame comparison and the controls or scenes exercised against a reference. [Testing](../development/tests.md#browser-and-file-runners)",
		"",
	];
	out.push(
		"## Frames",
		"",
		frameCoverage ??
			`The frame comparison opens all ${reg.states.length} [registered states](states.md) at its default widths and captures the first viewports.`,
		"",
	);
	out.push(
		"## Presses",
		"",
		"The sweep opens each selected page at its plain address. It presses each control on a fresh load and records the destinations of leaving links. The sound option also compares the Web Audio calls for each press.",
		"",
		...sweptPages(site, reg).map((path) => `- \`${path}\``),
		"",
	);
	const presses = scenes("presses", site);
	if (site === "cloudsunset")
		out.push(
			"The date-dial scene uses a month in the form `<year>-<month>`. The press registry holds its exact address.",
			"",
		);
	if (presses.length)
		out.push(
			"Named scenes exercise chains of actions in the registered order.",
			"",
			"| Scene | Opens At | Steps |",
			"|---|---|---|",
			...sceneRows(presses, false),
			"",
		);
	const plays = reg.states.filter((state) => state.plays);
	out.push(
		"## Motion",
		"",
		plays.length
			? `The motion comparison captures the ${plays.length} [registered states](states.md) that animate on arrival.`
			: "The page registry specifies no motion on arrival.",
		"",
	);
	const motion = scenes("motion", site);
	if (motion.length)
		out.push(
			"These scenes start motion through an action and capture the indicated moments.",
			"",
			"| Scene | Opens At | Steps | Held At (ms) |",
			"|---|---|---|---|",
			...sceneRows(motion, true),
			"",
		);
	return out.join("\n");
}

// the docs an app's registries give: [path from the repository's root, text], in the site's folder of docs/
async function registryDocs(site) {
	const A = join(ROOT, "src", site),
		D = `docs/${site}`;
	const docs = [];
	if (openSourceFiles(ROOT).hasPath(join(A, "pages.json"))) {
		const reg = JSON.parse(
			openSourceFiles(ROOT).readFile(join(A, "pages.json"), "utf8"),
		);
		let frameCoverage;
		if (site === "cloudsoup") {
			const { areas } = await import(
				openSourceFiles(ROOT).locate("src/cloudsoup/pages/read-reference.mjs")
			);
			const { pickSample } = await import("../../tests/frames/sample.mjs");
			const { sampledStates } = await import("../../tests/frames/states.mjs");
			const sample = pickSample(areas, reg);
			const file = "tests/frames/cloudsoup.sample.json";
			docs.push([file, JSON.stringify(sample, null, 2) + "\n"]);
			frameCoverage = `The default run compares all ${sampledStates(reg, sample).length} states of the ${sample.length} pages in \`${file}\` at the runner's default widths. Use \`--all\` for all ${reg.states.length} registered states.`;
		}
		docs.push(
			[`${D}/states.md`, statesDoc(site, reg)],
			[`${D}/cases.md`, casesDoc(site, reg, frameCoverage)],
		);
	}
	if (openSourceFiles(ROOT).hasPath(join(A, "assets", "assets.json")))
		docs.push([
			`${D}/assets.md`,
			assetsDoc(
				JSON.parse(
					openSourceFiles(ROOT).readFile(
						join(A, "assets", "assets.json"),
						"utf8",
					),
				),
			),
		]);
	docs.push(...rulesDocs(site));
	const keyboard = keyboardDoc(site);
	if (keyboard) docs.push([`${D}/keyboard.md`, keyboard]);
	return docs;
}

export async function repositoryDocs(root = ROOT) {
	return (await import("./repository.mjs")).repositoryDocs(root);
}

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
	const [target, ...extra] = process.argv.slice(2);
	const apps = readApps(ROOT, undefined, openSourceFiles(ROOT));
	const targets = [...apps, FAMILY, "repository"];
	if (extra.length || (target !== "all" && !targets.includes(target))) {
		console.error(
			"usage: node scripts/generate/docs.mjs <all|site|family|repository>",
		);
		process.exit(2);
	}
	const docs = [];
	for (const name of target === "all" ? targets : [target]) {
		if (name === FAMILY) docs.push(keepingDoc());
		else if (name === "repository") docs.push(...(await repositoryDocs()));
		else docs.push(...(await registryDocs(name)));
	}
	for (const [p, text] of docs) {
		const f = join(ROOT, p);
		mkdirSync(dirname(f), { recursive: true });
		writeFileSync(f, text);
		console.log(`docs: ${p} written`);
	}
}

export { registryDocs };
