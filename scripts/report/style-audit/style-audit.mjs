// Audit the bundled stylesheets so the scale verdict reflects what the products deliver.
// Usage: [--only=<site>] [--totals] [--colours]
import { readCssWithoutComments } from "../../shared/delivery/css-declarations.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { AUDIT_POLICY, MAX_SPELLINGS, PRODUCT_NAMES } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SITES } from "../../../src/sites.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { measureStyleUses } from "./read-style-facts.mjs";
import {
	readAuditScale,
	parseLengthInPixels,
	readLengthKind,
	readDurationKind,
	readCurveKind,
} from "./measure-audit-scale.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HEX_COLOUR = /#[0-9a-fA-F]{3,8}\b/g;
const COLOUR_VALUE = /#[0-9a-f]{3,8}|rgb/i;
const readPhysicalScale = (address) =>
	readSourceRecord(
		buildSourceFileReader(ROOT).read(join(ROOT, address), "utf8"),
	);
const readBuiltStylesheet = (address) => {
	const file = join(ROOT, address);
	return existsSync(file) ? readFileSync(file, "utf8") : undefined;
};
const renderTableRow = (cells) => "| " + cells.join(" | ") + " |";
const renderSpellings = (entry) =>
	[...entry.spellings]
		.slice(0, MAX_SPELLINGS)
		.map((value) => "`" + value + "`")
		.join(", ");

const formatColourUsage = (css, tokens) => {
	const lines = [];

	const hexColourCounts = new Map();

	for (const match of css.matchAll(HEX_COLOUR))
		hexColourCounts.set(
			match[0].toLowerCase(),
			(hexColourCounts.get(match[0].toLowerCase()) || 0) + 1,
		);
	lines.push(
		"Colours: " +
			[...hexColourCounts]
				.sort((left, right) => right[1] - left[1])
				.map(([hexColour, count]) => `${hexColour}×${count}`)
				.join(" "),
		"",
	);
	lines.push(
		"Colour tokens: " +
			[...tokens]
				.filter(([, value]) => COLOUR_VALUE.test(value))
				.map(([name, value]) => `${name}=${value}`)
				.join(" "),
		"",
	);

	return lines;
};

const writeLengthAuditSections = (tally, lines, scale) => {
	let off = 0;
	let total = 0;

	for (const category of ["type", "space", "radius"]) {
		lines.push(
			`### ${{ type: "Type sizes", space: "Space (padding, margin, gap)", radius: "Radius" }[category]}`,
			"",
			renderTableRow(["value", "as written", "uses", "step", "action"]),
			renderTableRow(["---", "---", "---:", "---", "---"]),
		);
		for (const [value, entry] of [...tally[category]].sort(
			(left, right) =>
				(parseLengthInPixels(left[0])?.px ?? Infinity) -
				(parseLengthInPixels(right[0])?.px ?? Infinity),
		)) {
			total += entry.count;
			const { shown, step, action, isOffScale } = readLengthKind(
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

	return { off, total };
};

const buildStylesheetAudit = ({
	name,
	address,
	stylesheet,
	scale,
	colours,
}) => {
	const css = readCssWithoutComments(stylesheet);
	const { declarations, tokens, tally } = measureStyleUses(css);
	const lines = [
		`## ${name}`,
		"",
		`File: \`${address}\`. ${declarations.length} declarations, ${tokens.size} custom properties.`,
		"",
	];
	let { off, total } = writeLengthAuditSections(tally, lines, scale);

	lines.push(
		"### Durations",
		"",
		"Two tempos: the interface answers fast (`--duration-1` to `--duration-3`); the world is watched (`--duration-4` to `--duration-7`). A world's motion under `--duration-4` is **too short**.",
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
		(left, right) => parseFloat(left[0]) - parseFloat(right[0]),
	)) {
		total += entry.count;
		const { value, spelling, what, tempo, exact, take, verdict, isOffScale } =
			readDurationKind(key, [...entry.spellings][0], scale);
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
		const { step, action, isOffScale } = readCurveKind(value, scale);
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
	if (colours) lines.push(...formatColourUsage(css, tokens));

	return { lines, total, off };
};

export const runStyleAudit = (
	args,
	{
		sites = SITES,
		readScale = readPhysicalScale,
		readStylesheet = readBuiltStylesheet,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
	} = {},
) => {
	const products = Object.keys(sites);
	const scope = args.find(
		(arg) => arg === "--only" || arg.startsWith("--only="),
	);
	const only = scope === "--only" ? "" : scope?.slice("--only=".length);
	if (scope && !products.includes(only)) {
		writeProblem(
			`audit: unsupported scope ${only ?? ""}; supported products: ${products.join(", ")}`,
		);
		return 2;
	}

	const scale = readAuditScale(
		readScale(REPOSITORY_LAYOUT.familyScale),
		AUDIT_POLICY,
	);
	const colours = args.includes("--colours");
	const auditLines = ["# The audit"];
	const sums = [];
	for (const product of only ? [only] : products) {
		const { config, styles } = sites[product];
		const output = styles && { ...config.styles, ...styles }.out;
		if (!output) {
			writeProblem(`audit: no registered stylesheet output for ${product}`);
			return 2;
		}

		const address = `dist/${output}`;
		const stylesheet = readStylesheet(address);
		if (stylesheet === undefined) {
			writeProblem(`audit: no ${address}: build the site first`);
			return 2;
		}

		const name = Object.hasOwn(PRODUCT_NAMES, product)
			? PRODUCT_NAMES[product]
			: product;
		const result = buildStylesheetAudit({
			name,
			address,
			stylesheet,
			scale,
			colours,
		});
		auditLines.push(...result.lines);
		sums.push(`${name} ${result.total}/${result.off}`);
	}
	if (!args.includes("--totals")) writeLine(auditLines.join("\n"));
	writeLine(`audit: ${sums.length} sites, uses/off-scale: ${sums.join(", ")}`);
	return 0;
};

if (import.meta.main) process.exitCode = runStyleAudit(process.argv.slice(2));
