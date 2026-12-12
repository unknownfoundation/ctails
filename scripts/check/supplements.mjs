// Supplement files match their registrations and local task IDs. Each marked AWS fact records who checked it and when.
// A supplement is a `.json` file directly in `src/<site>/supplements/` (listed in that
// site's `pages/config.mjs` under `supplements`, by name) or in `src/shared/supplements/`; its keys are `task`,
// `holds` and `values` and no other. A product's supplement names a task in that product's register.
// A family supplement may name a task in any public product's register. A
// fact about AWS is an object of `values`, at any depth, that holds `"aws": true`. It requires `checkedBy`
// and `checkedOn`. The count includes any waiting facts the check refuses. A site whose `pages/config.mjs` lists
// supplements and whose folder holds none of them, a listed name with no file and a file no list names are findings.
// A site with no `supplements` key and no
// folder is read as having none, and a run over such a tree reads 0 supplements and is green. Its unit is a site (its
// pages/config.mjs and its folder), with the supplements counted beside; a run that reads no site ends red.
//
// Blind to: a fact about AWS written without `"aws": true` (the doc says every such fact carries the mark), a task
// that exists but is the wrong one, and a supplement's own sense.
// It reads the raw files, not a build's output; the law
// is about files at rest, so no browser test holds it.
//
//   node scripts/check/supplements.mjs [<site>] [--root=<folder>]
import { readPageSettings } from "../build/places.mjs";
import { join } from "node:path";
import {
	pathExists,
	ROOT,
	ALL_APPS,
	APPS,
	only,
	rel,
	read,
	report,
	localPath,
} from "./lib.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

const CROSS_PRODUCT_FOLDER = join(ROOT, "src/shared", "supplements");
const KEYS = ["holds", "task", "values"];
const SUPPLEMENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const CALENDAR_DAY_LENGTH = "YYYY-MM-DD".length;
const ENDING = ".json";
if (process.argv.some((arg) => /^--tasks(?:=|$)/.test(arg))) {
	console.error(
		"supplements: use the task registers inside the site selected by --root",
	);
	process.exit(2);
}
const taskRegister = (site) => join(ROOT, "data", site, "task-ids.json");
const crossProductTaskRegisters = ALL_APPS.filter((site) =>
	site.startsWith("cloud"),
).map(taskRegister);

const findings = [];
let supplementsRead = 0;
let sitesRead = 0;
let factsWaiting = 0;
let taskRegistersRead = 0;

function isCalendarDay(text) {
	const day = new Date(`${text}T00:00:00Z`);
	return (
		!Number.isNaN(day.getTime()) &&
		day.toISOString().slice(0, CALENDAR_DAY_LENGTH) === text
	);
}
const isFilled = (text) => typeof text === "string" && text.trim() !== "";
const filesOf = (folder) =>
	pathExists(folder)
		? openSourceFiles(ROOT)
				.entries(folder)
				.map((entry) => entry.name)
		: [];

const taskIdsByRegister = new Map();
function readTaskIds(file) {
	if (taskIdsByRegister.has(file)) return taskIdsByRegister.get(file);
	const where = rel(file);
	const ids = new Set();
	taskIdsByRegister.set(file, ids);
	if (!pathExists(file))
		findings.push(`${where}: the register of tasks does not exist`);
	else if (!localPath(file))
		findings.push(`${where}: the register is outside the site`);
	else {
		try {
			const source = read(file);
			taskRegistersRead++;
			const tasks = JSON.parse(source);
			if (!Array.isArray(tasks) || !tasks.length)
				findings.push(`${where}: the register holds no task`);
			else {
				for (const [index, task] of tasks.entries()) {
					if (isFilled(task?.id)) ids.add(task.id);
					else
						findings.push(`${where}: tasks[${index}] must hold a nonempty id`);
				}
			}
		} catch (error) {
			const problem =
				error instanceof SyntaxError
					? `the register is not JSON (${error.message})`
					: `cannot read the register (${error.code ?? error.message})`;
			findings.push(`${where}: ${problem}`);
		}
	}
	return ids;
}

// every object of the values that states a fact about AWS has its check
function checkAwsFacts(where, value, path) {
	if (Array.isArray(value)) {
		value.forEach((v, i) => {
			checkAwsFacts(where, v, `${path}[${i}]`);
		});
		return;
	}
	if (value === null || typeof value !== "object") return;
	if ("aws" in value) {
		if (typeof value.aws !== "boolean")
			findings.push(
				`${where}: ${path}.aws is ${JSON.stringify(value.aws)}, not true or false`,
			);
		else if (value.aws && "waits" in value) {
			if (!isFilled(value.waits))
				findings.push(
					`${where}: ${path}.waits is empty: it names who checks the fact`,
				);
			else if ("checkedBy" in value || "checkedOn" in value)
				findings.push(
					`${where}: ${path} waits for a check and holds checkedBy or checkedOn: a fact is checked or waits, not both`,
				);
			else {
				findings.push(`${where}: ${path} is not listed as a waiting entry`);
				factsWaiting++;
			}
		} else if (value.aws) {
			if (!isFilled(value.checkedBy))
				findings.push(
					`${where}: ${path} states a fact about AWS and has no checkedBy`,
				);
			if (!isCalendarDay(value.checkedOn))
				findings.push(
					`${where}: ${path} states a fact about AWS and its checkedOn is ${JSON.stringify(value.checkedOn)}, not a day (YYYY-MM-DD)`,
				);
		}
	}
	for (const [k, v] of Object.entries(value))
		checkAwsFacts(where, v, `${path}.${k}`);
}

function checkSupplement(file, registers) {
	const where = rel(file);
	const name = file.replace(/^.*\//, "").replace(/\.json$/, "");
	supplementsRead++;
	if (!SUPPLEMENT_NAME.test(name))
		findings.push(`${where}: the name "${name}" is not kebab-case words`);
	let supplement;
	try {
		supplement = JSON.parse(read(file));
	} catch (err) {
		findings.push(`${where}: not JSON (${err.message})`);
		return;
	}
	if (
		supplement === null ||
		typeof supplement !== "object" ||
		Array.isArray(supplement)
	) {
		findings.push(`${where}: is not an object of task, holds and values`);
		return;
	}
	for (const k of KEYS)
		if (!(k in supplement)) findings.push(`${where}: lacks "${k}"`);
	for (const k of Object.keys(supplement))
		if (!KEYS.includes(k))
			findings.push(`${where}: holds "${k}", which a supplement does not`);
	if ("task" in supplement) {
		if (!registers.length)
			findings.push(`${where}: no task registers in site data`);
		const taskIds = registers.map(readTaskIds);
		if (
			taskIds.some((ids) => ids.size) &&
			!taskIds.some((ids) => ids.has(supplement.task))
		) {
			const source =
				registers.length === 1
					? rel(registers[0]) + " does"
					: "the public product registers do";
			findings.push(
				`${where}: names the task ${JSON.stringify(supplement.task)}, which ${source} not hold`,
			);
		}
	}
	if ("holds" in supplement && !isFilled(supplement.holds))
		findings.push(`${where}: "holds" is empty`);
	if ("values" in supplement) {
		const v = supplement.values;
		if (v === null || typeof v !== "object" || Object.keys(v).length === 0)
			findings.push(`${where}: "values" holds nothing`);
		else checkAwsFacts(where, v, "values");
	}
}

// a site's folder against the names its pages/config.mjs lists
for (const a of APPS) {
	const build = join(ROOT, "src", a, "pages/config.mjs");
	if (!pathExists(build)) continue;
	sitesRead++;
	const folder = join(ROOT, "src", a, "supplements");
	const listed = readPageSettings(build, ROOT).supplements;
	const present = filesOf(folder);
	if (listed === undefined) {
		for (const f of present)
			findings.push(
				`${rel(join(folder, f))}: src/${a}/pages/config.mjs lists no supplements`,
			);
		continue;
	}
	if (!Array.isArray(listed) || !listed.every((n) => typeof n === "string")) {
		findings.push(
			`src/${a}/pages/config.mjs: "supplements" is not a list of names`,
		);
		continue;
	}
	for (const n of listed) {
		if (!present.includes(`${n}.json`)) {
			findings.push(
				`src/${a}/supplements/${n}.json: pages/config.mjs lists it and the file does not exist`,
			);
		}
	}
	for (const f of present) {
		if (!f.endsWith(".json")) {
			findings.push(
				`${rel(join(folder, f))}: a supplements folder holds .json files alone`,
			);
			continue;
		}
		if (!listed.includes(f.slice(0, -ENDING.length)))
			findings.push(
				`${rel(join(folder, f))}: src/${a}/pages/config.mjs does not list it`,
			);
	}
	for (const f of present.filter((p) => p.endsWith(".json")))
		checkSupplement(join(folder, f), [taskRegister(a)]);
}

// the shared folder, read whole when the run is not narrowed to one site
if (!only) {
	for (const f of filesOf(CROSS_PRODUCT_FOLDER)) {
		if (!f.endsWith(".json")) {
			findings.push(
				`${rel(join(CROSS_PRODUCT_FOLDER, f))}: a supplements folder holds .json files alone`,
			);
			continue;
		}
		checkSupplement(join(CROSS_PRODUCT_FOLDER, f), crossProductTaskRegisters);
	}
}

report("supplements", findings, [
	[sitesRead, "sites", "no app holds a pages/config.mjs"],
	[supplementsRead, "supplements"],
	[factsWaiting, "waiting facts about AWS"],
	[taskRegistersRead, "task registers"],
]);
