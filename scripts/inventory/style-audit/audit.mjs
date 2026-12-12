// The audit of the four sites against the family's scale: every type size, space (padding, margin, gap), radius,
// duration and curve each site's bundled stylesheet uses (dist/<site>/<site>.css, the family's shared parts
// and the site's own, as the site ships them), counted, each mapped to a step of the scale
// (src/shared/tokens/scale.tokens.json) or given the step to take instead. Reads only; prints Markdown to the
// terminal, then one count line: each site's uses and how many of them are off the scale. Build the sites first.
//
//   node scripts/inventory/style-audit/audit.mjs [--only=<site>] [--totals] [--colours]
//     --only     one site       --totals   the count line alone       --colours  each site's colours and colour tokens
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openSourceFiles } from "../../repository/source-files.mjs";
import { removeCssComments, measureStyleUses } from "./style-facts.mjs";
import {
	readAuditScale,
	lengthInPixels,
	classifyLength,
	classifyDuration,
	classifyCurve,
} from "./audit-scale.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SCALE_FILE = join(ROOT, "src/shared", "tokens", "scale.tokens.json");
const SITES = [
	["Cloud Soup", "cloudsoup"],
	["Cloud Balloon", "cloudballoon"],
	["Cloud Forest", "cloudforest"],
	["Cloud Sunset", "cloudsunset"],
];
const scope = process.argv.find(
	(arg) => arg === "--only" || arg.startsWith("--only="),
);
const ONLY = scope === "--only" ? "" : scope?.slice("--only=".length);
if (scope && !SITES.some(([, site]) => site === ONLY)) {
	console.error(
		`audit: unsupported scope ${ONLY ?? ""}; supported products: ${SITES.map(([, site]) => site).join(", ")}`,
	);
	process.exit(2);
}
const HEX_COLOUR = /#[0-9a-fA-F]{3,8}\b/g;
const COLOUR_VALUE = /#[0-9a-f]{3,8}|rgb/i;
const AS_SHOWN = 4; // how many spellings of a value a row shows
const scale = readAuditScale(
	JSON.parse(openSourceFiles(ROOT).read(SCALE_FILE, "utf8")),
);
const renderTableRow = (cells) => "| " + cells.join(" | ") + " |";
const renderSpellings = (entry) =>
	[...entry.spellings]
		.slice(0, AS_SHOWN)
		.map((value) => "`" + value + "`")
		.join(", ");

function audit(name, site) {
	const file = join(ROOT, "dist", site, `${site}.css`);
	if (!existsSync(file)) {
		console.error(`audit: no dist/${site}/${site}.css: build the site first`);
		process.exit(2);
	}
	const css = removeCssComments(readFileSync(file, "utf8"));
	const { declarations, tokens, tally } = measureStyleUses(css);
	const lines = [
		`## ${name}`,
		"",
		`File: \`dist/${site}/${site}.css\`. ${declarations.length} declarations, ${tokens.size} custom properties.`,
		"",
	];
	let off = 0,
		total = 0;
	for (const category of ["type", "space", "radius"]) {
		lines.push(
			`### ${{ type: "Type sizes", space: "Space (padding, margin, gap)", radius: "Radius" }[category]}`,
			"",
			renderTableRow(["value", "as written", "uses", "step", "action"]),
			renderTableRow(["---", "---", "---:", "---", "---"]),
		);
		for (const [value, entry] of [...tally[category]].sort(
			(a, b) =>
				(lengthInPixels(a[0])?.px ?? Infinity) -
				(lengthInPixels(b[0])?.px ?? Infinity),
		)) {
			total += entry.count;
			const { shown, step, action, isOffScale } = classifyLength(
				category,
				value,
				scale,
			);
			if (isOffScale) off += entry.count;
			lines.push(
				renderTableRow([
					shown,
					renderSpellings(entry),
					entry.count,
					step,
					action,
				]),
			);
		}
		lines.push("");
	}
	lines.push(
		"### Durations",
		"",
		"Two tempos: the interface answers fast (`--d-1` to `--d-3`); the world is watched (`--d-4` to `--d-7`). A world's motion under `--d-4` is **too short**.",
		"",
		renderTableRow([
			"value",
			"as written",
			"what it is",
			"tempo",
			"uses",
			"step now",
			"take",
			"verdict",
		]),
		renderTableRow(["---", "---", "---", "---", "---:", "---", "---", "---"]),
	);
	for (const [key, entry] of [...tally.duration].sort(
		(a, b) => parseFloat(a[0]) - parseFloat(b[0]),
	)) {
		total += entry.count;
		const { value, spelling, what, tempo, exact, take, verdict, isOffScale } =
			classifyDuration(key, [...entry.spellings][0], scale);
		if (isOffScale) off += entry.count;
		lines.push(
			renderTableRow([
				value,
				"`" + spelling + "`",
				what,
				tempo,
				entry.count,
				exact ? "`" + exact[0] + "`" : "no step",
				take.startsWith("--") ? "`" + take + "`" : take,
				verdict,
			]),
		);
	}
	lines.push(
		"",
		"### Curves",
		"",
		renderTableRow(["curve", "as written", "uses", "step", "action"]),
		renderTableRow(["---", "---", "---:", "---", "---"]),
	);
	for (const [value, entry] of tally.curve) {
		total += entry.count;
		const { step, action, isOffScale } = classifyCurve(value, scale);
		if (isOffScale) off += entry.count;
		lines.push(
			renderTableRow([
				"`" + value + "`",
				renderSpellings(entry),
				entry.count,
				step.startsWith("--") ? "`" + step + "`" : step,
				action,
			]),
		);
	}
	lines.push(
		"",
		`**${name}: ${total} uses counted, ${off} off the scale.**`,
		"",
	);
	if (process.argv.includes("--colours")) {
		const hex = new Map();
		for (const m of css.matchAll(HEX_COLOUR))
			hex.set(m[0].toLowerCase(), (hex.get(m[0].toLowerCase()) || 0) + 1);
		lines.push(
			"Colours: " +
				[...hex]
					.sort((a, b) => b[1] - a[1])
					.map(([h, n]) => `${h}×${n}`)
					.join(" "),
			"",
		);
		lines.push(
			"Colour tokens: " +
				[...tokens]
					.filter(([, v]) => COLOUR_VALUE.test(v))
					.map(([k, v]) => `${k}=${v}`)
					.join(" "),
			"",
		);
	}
	return { lines, total, off };
}

const out = ["# The audit"],
	sums = [];
for (const [name, site] of SITES.filter(([, s]) => !ONLY || s === ONLY)) {
	const r = audit(name, site);
	out.push(...r.lines);
	sums.push(`${name} ${r.total}/${r.off}`);
}
if (!process.argv.includes("--totals")) console.log(out.join("\n"));
console.log(`audit: ${sums.length} sites, uses/off-scale: ${sums.join(", ")}`);
