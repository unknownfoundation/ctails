// The proof of the geometry test: it runs on the planted pages of this folder (planted/src/planted: each page a fault of one
// kind, a page that holds, and a page of things that look like faults and are not) and holds the findings it prints to
// exactly the ones each page was made to give, at each of the three widths. A fault that is not found, a finding on a page
// that holds, or a finding that is another kind than planted, ends the proof red.
//
// Usage: [--port=9800]
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { flag } from "../../../scripts/shared/testing/roots.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = "planted";
const DEFAULT_PORT = 9800;
const [PHONE, TABLET, DESKTOP] = ["360", "768", "1440"];
const WIDTHS = [PHONE, TABLET, DESKTOP];
const SIDEWAYS = /^sideways scroll: the page is 908 px wide/;
const WIDER = /^data-field "[^"]+" \([^)]+\): wider than its box/;
const TALLER = /^data-field "[^"]+" \([^)]+\): taller than its box/;
const CUT = /^data-field "[^"]+" \([^)]+\): cut by div\.frame/;
const CUT_AWAY = /^data-field "[^"]+" \([^)]+\): cut by div\.card/;
const COLLAPSED =
	/^data-field "[^"]+" \([^)]+\): taller than its box: its content is \d+ px in a box of 0 px/;
const CUT_BY_CHILD =
	/^data-field "[^"]+" \(span\.clip "[^"]*" inside p "[^"]*"\): wider than its box: its content is \d+ px in a box of 50 px/;
const TERMINAL_COUNT =
	/^geometry: (?<site>\S+): (?<states>\d+) states × (?<views>\d+) views, \d+ data-field elements read, \d+ unseen, (?<findings>\d+) findings$/;
// the findings each planted page gives, by the widths it gives them at (every width where the width is not named)
const PLANTED = {
	"planted/sideways.html": {
		[PHONE]: [SIDEWAYS],
		[TABLET]: [SIDEWAYS],
		[DESKTOP]: [],
	},
	"planted/cut-away.html": { every: [CUT_AWAY] },
	"planted/collapsed.html": { every: [COLLAPSED] },
	"planted/cut-by-child.html": { every: [CUT_BY_CHILD] },
	"planted/cut-width.html": { every: [WIDER] },
	"planted/cut-height.html": { every: [TALLER] },
	"planted/spill.html": { every: [WIDER] },
	"planted/cut-by-ancestor.html": { every: [CUT] },
	"planted/clean.html": { every: [] },
	"planted/lookalikes.html": { every: [] },
};

const port = flag(process.argv.slice(2), "port", String(DEFAULT_PORT));
const run = spawnSync(
	process.execPath,
	[
		join(HERE, "run.mjs"),
		SITE,
		`--root=${join(HERE, "../../browser/shared/geometry/planted")}`,
		`--port=${port}`,
	],
	{ encoding: "utf8" },
);
if (![0, 1].includes(run.status)) {
	const reason =
		run.error?.message ??
		(run.signal ? "signal " + run.signal : `exit ${run.status}`);
	console.log(
		`geometry proof: the run did not complete (${reason}): ${run.stderr?.trim() || run.stdout?.trim() || "no child output"}`,
	);
	process.exit(1);
}
const expectedFindings = new Map(
	Object.entries(PLANTED).flatMap(([page, widths]) =>
		WIDTHS.map((width) => [
			`${page} at ${width}`,
			widths[width] ?? widths.every,
		]),
	),
);
const measured = new Map();
const found = new Map();
const lines = run.stdout.trimEnd().split("\n");
for (const line of lines) {
	const measurement = /^MEASURED (.+)$/.exec(line);
	if (measurement) {
		const [, identity] = measurement;
		measured.set(identity, (measured.get(identity) ?? 0) + 1);
	}
	const observation = /^FOUND {3}(\S+ at \d+): (.*)$/.exec(line);
	if (observation) {
		const [, identity, finding] = observation;
		found.set(identity, [...(found.get(identity) ?? []), finding]);
	}
}
const problems = [];
const findingCount = [...found.values()].reduce(
	(total, findings) => total + findings.length,
	0,
);
const summary = TERMINAL_COUNT.exec(lines.at(-1))?.groups;
if (!summary || summary.site !== SITE) {
	problems.push(`missing terminal geometry count for ${SITE}`);
} else if (
	Number(summary.states) !== Object.keys(PLANTED).length ||
	Number(summary.views) !== WIDTHS.length ||
	Number(summary.findings) !== findingCount
) {
	problems.push(
		`terminal geometry count conflicts with the planted view plan or ${findingCount} reported findings`,
	);
}
if (run.status !== Number(findingCount > 0)) {
	problems.push(
		`exit ${run.status} conflicts with ${findingCount} reported findings`,
	);
}
let red = 0;
let green = 0;
let checked = 0;
for (const [identity, expected] of expectedFindings) {
	const measurements = measured.get(identity) ?? 0;
	if (!measurements) {
		problems.push(`${identity}: missing measurement`);
		continue;
	}
	checked++;
	if (measurements !== 1) {
		problems.push(
			`${identity}: duplicate measurement (${measurements} records)`,
		);
		continue;
	}
	const actual = found.get(identity) ?? [];
	if (
		actual.length !== expected.length ||
		!expected.every((pattern, index) => pattern.test(actual[index]))
	) {
		problems.push(
			`${identity}: expected ${expected.length} finding${expected.length === 1 ? "" : "s"} of the planted kind, got ${actual.length}${actual.length ? `: ${actual.join(" | ")}` : ""}`,
		);
		continue;
	}
	if (expected.length) red++;
	else green++;
}
for (const identity of measured.keys()) {
	if (!expectedFindings.has(identity))
		problems.push(`${identity}: unexpected measurement`);
}
for (const identity of found.keys()) {
	if (!expectedFindings.has(identity))
		problems.push(`${identity}: unexpected finding`);
}
for (const problem of problems) console.log(`geometry proof: ${problem}`);
console.log(
	`geometry proof: ${checked} page views, ${red} planted faults red, ${green} clean views green, ${problems.length} problems`,
);
process.exit(problems.length ? 1 : 0);
