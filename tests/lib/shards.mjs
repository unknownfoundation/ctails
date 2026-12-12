// node tests/lib/shards.mjs <addresses|frames|presses|motion|geometry> <site> --shards=n [--port=9250] [runner flags]
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { realpathSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, resolve } from "node:path";
import {
	flag,
	knownAs,
	registry,
	ROOT,
	roots,
	RUN_FAILED,
	sitesOf,
} from "./roots.mjs";

const RUNNERS = ["addresses", "frames", "presses", "motion", "geometry"];
const DEFAULT_PORT = 9250;
const MAX_PORT = 65535;
const COMPARISONS =
	/^(?:(\d+) states × (\d+) views = )?(\d+) compared, (\d+) differ, (\d+) unsteady, (\d+) broken(?:, (\d+) slow \(passed on a second take\))?(?:, (\d+) steady on a second take)?(?:; (\d+) lines of sound heard)?$/;
const GEOMETRY =
	/^geometry: ([^:]+): (\d+) states × (\d+) views, (\d+) data-field elements read, (\d+) unseen, (\d+) findings(?: .*)?$/;
const ADDRESSES =
	/^built-addresses: (\d+) addresses selected, (\d+) views checked, (\d+) views measured, (\d+) Forest cases checked, (\d+) Balloon cases checked, (\d+) skipped, (\d+) kinds, (\d+) findings in \d+ ms$/;
const CHIPS = /^geometry: (\d+) group chips measured at \d+ px$/;
const ADDRESS_SCOPE = /^built-addresses scope: (\S+)$/;
const FRAME_SCOPE = /^== ([a-z][a-z0-9-]*): (?!not built in )/;
const VISIBILITY_FINDING = /^(\S+) (\S+) (\d+)x(\d+) (G\d+) (.+?) (\{.*\})$/;
const ADDRESS_OBSERVATION = "address observation: ";
const GEOMETRY_MEASUREMENT = "MEASURED ";
const OBSERVATION_STATUSES = new Set([
	"planned",
	"attempted",
	"measured",
	"missing",
	"failed",
	"due",
]);
const OBSERVATION_KINDS = new Set([
	"view",
	"case",
	"family key",
	"interface words",
]);

const ADDRESS_VIEW = "registered view";
const NARROW_VIEW = "Balloon narrow view";
const SUNSET_ADDRESS = "Sunset address check";
const SCRIPTS_OFF = "scripts off";

export function readAddressCounts(line) {
	const match = ADDRESSES.exec(line);
	if (!match) return null;
	const values = match.slice(1).map(Number);
	if (!values.every(Number.isSafeInteger)) return null;
	const [
		selected,
		checked,
		measured,
		plays,
		balloon,
		skipped,
		kinds,
		findings,
	] = values;
	return {
		"addresses selected": selected,
		"views checked": checked,
		"views measured": measured,
		"Forest cases checked": plays,
		"Balloon cases checked": balloon,
		skipped,
		kinds,
		findings,
	};
}

function countsOf(runner, line, scope) {
	if (runner === "addresses") {
		const counts = readAddressCounts(line);
		return counts ? { scope, counts } : null;
	}
	if (runner === "geometry") {
		const match = GEOMETRY.exec(line);
		if (!match) return null;
		const [states, views, read, unseen, findings] = match.slice(2).map(Number);
		return {
			scope: match[1],
			counts: {
				states,
				"state views": states * views,
				"data-field elements read": read,
				unseen,
				findings,
			},
		};
	}
	const comparison = COMPARISONS.exec(line);
	if (!comparison) return null;
	const [, states, , compared, differ, unsteady, broken, slow, steady, sound] =
		comparison;
	return {
		scope,
		counts: {
			...(states !== undefined && { states }),
			compared,
			differ,
			unsteady,
			broken,
			...(slow && { slow }),
			...(steady && { "steady on a second take": steady }),
			...(sound && { "lines of sound heard": sound }),
		},
	};
}

function observationAt(
	{ product, address },
	{ width, height },
	action,
	kind = "case",
) {
	return { product, address, width, height, action, kind };
}

function registeredObservations(visits, pageKeyCases) {
	return visits.flatMap(({ view, addresses, scriptsOff, balloonProbe }) => [
		...addresses.flatMap((address) => [
			observationAt(
				address,
				view,
				balloonProbe ? NARROW_VIEW : ADDRESS_VIEW,
				"view",
			),
			...(address.product === "cloudsunset"
				? [observationAt(address, view, SUNSET_ADDRESS)]
				: []),
			...(!balloonProbe
				? pageKeyCases(address).map(({ name }) =>
						observationAt(address, view, name, "family key"),
					)
				: []),
		]),
		...(scriptsOff ? [observationAt(scriptsOff, view, SCRIPTS_OFF)] : []),
	]);
}

function collectCases({
	addresses,
	soup,
	forest,
	views,
	cases,
	tab,
	page,
	root,
}) {
	const groups = [];
	const balloon = addresses.find(
		({ product, address }) =>
			product === "cloudballoon" &&
			!address.includes("?") &&
			!address.includes("#"),
	);
	if (soup) {
		const origin = { product: "cloudsoup", address: "cloudsoup/index.html" };
		for (const view of views) {
			const actions = cases.soupCases({
				tab,
				page,
				built: soup.built,
				assembled: resolve(root, "dist/cloudsoup"),
				viewport: view.mobile ? "phone" : "desktop",
			});
			const selected = soup.selectCases(
				actions.map((test) => ({ ...test, page: test.name, state: "" })),
			);
			groups.push({ origin, view, cases: selected });
		}
	}
	if (balloon) {
		for (const view of views) {
			const { width } = view;
			const actions = [
				...cases.balloonActionCases({
					tab,
					page,
					url: balloon.url,
					reachedState: cases.reachedState,
					width,
				}),
				...cases.balloonWindowCases({ page, url: balloon.url, width }),
				[SCRIPTS_OFF, () => cases.checkBalloonReading(tab, page, balloon.url)],
			].map(([name, run]) => ({ name, run }));
			groups.push({ origin: balloon, view, cases: actions });
		}
	}
	if (forest) {
		const origin = {
			product: "cloudforest",
			address: "cloudforest/index.html",
		};
		const actions = cases
			.forestCases(page, forest)
			.map((test) => ({ ...test, page: test.name, state: "" }));
		groups.push({ origin, view: views[0], cases: forest.selectCases(actions) });
	}
	return groups.map(({ origin, view, cases }) => ({
		origin,
		view,
		cases: cases.map((test) => ({
			...test,
			steps: (test.steps ?? [{ view, run: test.run }]).map((step) => ({
				...step,
				observation: observationAt(origin, step.view, test.name),
			})),
		})),
	}));
}

// The supervisor and the visitor each resolve the same registry and case declarations in their own process.
export async function planAddresses(
	scope,
	{ root = ROOT, selection = [], tab = {}, page = {} } = {},
) {
	const { PUBLIC_PRODUCTS } = await import("../../scripts/build/places.mjs");
	const { stateSelector } = await import("./selection.mjs");
	const { viewsOf } = await import("./browser.mjs");
	const { reachedState, registeredAddresses } = await import(
		"../addresses/registered.mjs"
	);
	const { registeredViewPlan } = await import(
		"../addresses/visibility/visit.mjs"
	);
	const { pageKeyCases } = await import("../addresses/page-keys.mjs");
	const { planInterfaceWordVisits } = await import(
		"../addresses/interface-words/run.mjs"
	);
	if (scope !== "all" && !PUBLIC_PRODUCTS.includes(scope)) {
		throw new Error("choose all or one of " + PUBLIC_PRODUCTS.join(", "));
	}
	const products = scope === "all" ? [...PUBLIC_PRODUCTS].sort() : [scope];
	const select = stateSelector(selection);
	const addresses = products.flatMap((product) => {
		const { b } = roots(product, ["--root=" + root], { comparison: false });
		const productUrl = pathToFileURL(b.path(product) + "/").href;
		return select(registeredAddresses(product, root)).map((state) => ({
			product,
			address: knownAs(state),
			productUrl,
			url: b.url(state.page, state.state),
			file: b.path(state.page),
		}));
	});

	const cases = { reachedState };
	let soup, forest;
	if (products.includes("cloudsoup")) {
		Object.assign(cases, await import("../addresses/soup.mjs"));
		soup = { built: join(root, "dist/cloudsoup"), selectCases: select };
	}
	if (products.includes("cloudballoon")) {
		Object.assign(
			cases,
			await import("../addresses/balloon.mjs"),
			await import("../addresses/windows.mjs"),
		);
	}
	if (products.includes("cloudforest")) {
		Object.assign(cases, await import("../addresses/forest.mjs"));
		forest = {
			root,
			browserTab: tab,
			registry: registry("cloudforest", root),
			selectCases: stateSelector(selection),
			built: process.env.FOREST_TEST_BUILD ?? join(root, "dist/cloudforest"),
			previousBuild: process.env.FOREST_TEST_PREVIOUS_BUILD,
		};
	}
	const views = viewsOf("360,1440").map(([, width, height], index) => ({
		width,
		height,
		mobile: index === 0,
	}));
	const groups = collectCases({
		addresses,
		soup,
		forest,
		views,
		cases,
		tab,
		page,
		root,
	});
	const wordProducts = products;
	const wordPlan = planInterfaceWordVisits(wordProducts, {
		root,
		select: stateSelector(selection),
	});
	const visits = [
		...registeredObservations(registeredViewPlan(addresses), pageKeyCases),
		...wordPlan.flatMap(({ views }) =>
			views.flatMap(({ visits }) =>
				visits.map(({ observation }) => observation),
			),
		),
	];
	const actions = groups.flatMap(({ origin, cases }) =>
		cases.map((test) => ({ ...test, product: origin.product })),
	);
	const observations = [
		...visits,
		...actions.flatMap(({ steps, skip }) =>
			steps.map(({ observation }) =>
				skip ? { ...observation, reason: skip } : observation,
			),
		),
	];
	const identities = new Set();
	for (const observation of observations) {
		const identity = addressIdentity(observation);
		if (identities.has(identity))
			throw new Error("duplicate planned address observation " + identity);
		identities.add(identity);
	}
	return {
		scope,
		products,
		addresses,
		visits,
		wordPlan,
		groups,
		observations,
		selected: addresses.length,
		views: visits.filter(({ kind }) => kind === "view").length,
		forest: actions.filter(
			({ product, skip }) => product === "cloudforest" && !skip,
		).length,
		balloon: actions.filter(({ product }) => product === "cloudballoon").length,
		soup: soup
			? actions.filter(({ product }) => product === "cloudsoup").length
			: undefined,
		skips: actions
			.filter(({ skip }) => skip)
			.map(({ name, skip }) => `${name}: ${skip}`),
	};
}

export function formatAddressObservation(status, observation, extra = {}) {
	return (
		ADDRESS_OBSERVATION + JSON.stringify({ status, ...observation, ...extra })
	);
}

export function addressIdentity({ product, address, width, height, action }) {
	return JSON.stringify([product, address, width, height, action]);
}

function readObservation(line, scope, problems) {
	let observation;
	try {
		observation = JSON.parse(line.slice(ADDRESS_OBSERVATION.length));
	} catch (error) {
		problems.push(`malformed address observation: ${error.message}`);
		return null;
	}
	const { product, address, action, width, height, status, kind } =
		observation ?? {};
	if (
		!OBSERVATION_STATUSES.has(status) ||
		!OBSERVATION_KINDS.has(kind) ||
		![product, address, action].every(
			(part) => typeof part === "string" && part,
		) ||
		![width, height].every((size) => Number.isSafeInteger(size) && size > 0) ||
		!address.startsWith(product + "/")
	) {
		problems.push(`unexpected address observation for ${scope}: ${line}`);
		return null;
	}
	return { ...observation, identity: addressIdentity(observation) };
}

export function checkAddressObservations(
	lines,
	plan,
	{ exit, totals, problems },
) {
	const expected = new Map(
		plan.observations.map((row) => [addressIdentity(row), row]),
	);
	const observations = lines
		.filter((line) => line.startsWith(ADDRESS_OBSERVATION))
		.map((line) => readObservation(line, plan.scope, problems))
		.filter(Boolean);
	const seen = new Set();
	const resolved = new Map();
	for (const row of observations) {
		const { identity, status, kind } = row;
		const planned = expected.get(identity);
		if (!planned || planned.kind !== kind) {
			problems.push(
				`unexpected address observation for ${plan.scope}: ${identity} (${kind})`,
			);
			continue;
		}
		const key = JSON.stringify([status, identity]);
		if (seen.has(key))
			problems.push(`duplicate ${status} observation ${identity}`);
		seen.add(key);
		if (status === "planned" || status === "attempted") continue;
		if (resolved.has(identity))
			problems.push(`conflicting observation results for ${identity}`);
		resolved.set(identity, status);
		if (
			(planned.reason && (status !== "due" || row.reason !== planned.reason)) ||
			(!planned.reason && status === "due")
		) {
			problems.push(`unexpected due result for ${identity}`);
		}
	}
	for (const identity of expected.keys()) {
		if (!seen.has(JSON.stringify(["planned", identity])))
			problems.push(`missing planned observation ${identity}`);
		if (!resolved.has(identity))
			problems.push(`missing result for planned observation ${identity}`);
	}
	if (
		exit === 0 &&
		[...resolved.values()].some(
			(status) => status === "missing" || status === "failed",
		)
	) {
		problems.push("exit 0 with missing or failed address observations");
	}
	const measured = [...resolved].filter(
		([identity, status]) =>
			status === "measured" && expected.get(identity).kind === "view",
	).length;
	const selected = totals["addresses selected"];
	const checked = totals["views checked"];
	const terminalMeasured = totals["views measured"];
	if (
		selected !== plan.selected ||
		checked !== plan.views ||
		terminalMeasured !== measured
	) {
		problems.push(
			`${plan.selected} addresses planned, ${selected} selected, ${plan.views} views planned, ${checked} checked, ${terminalMeasured} measured (observed ${measured})`,
		);
	}
	for (const [product, planned] of [
		["Forest", plan.forest],
		["Balloon", plan.balloon],
	]) {
		const actual = totals[product + " cases checked"];
		if (actual !== planned)
			problems.push(`${product} cases planned ${planned}, checked ${actual}`);
	}
	if (totals.skipped !== plan.skips.length)
		problems.push(
			`${plan.skips.length} skips planned, ${totals.skipped} reported`,
		);
	return observations;
}

async function selectGeometry(site, args) {
	const { stateSelector } = await import("./selection.mjs");
	const { viewsOf } = await import("./browser.mjs");
	const root = resolve(flag(args, "root", ROOT));
	const candidates = registry(site, root).states;
	if (!candidates.length)
		throw new Error(`${site}: no state to open: it read nothing`);
	const states = stateSelector(args)(candidates);
	const requestedViews = flag(args, "views");
	const views = viewsOf(requestedViews ?? "360,768,1440");
	if (site === "cloudsunset" && requestedViews === undefined) {
		const { ZOOM_VIEW } = await import("../geometry/sunset.mjs");
		views.splice(1, 0, ZOOM_VIEW);
	}
	return { root, states, views };
}

function checkGeometryObservations(observations, plan, totals, problems) {
	const expected = new Set(
		plan.states.flatMap((state) =>
			plan.views.map(([name]) => `${knownAs(state)} at ${name}`),
		),
	);
	for (const { identity } of observations) {
		if (!expected.delete(identity))
			problems.push(`unexpected geometry observation ${identity}`);
	}
	for (const identity of expected)
		problems.push(`missing geometry observation ${identity}`);
	if (observations.length !== totals["state views"]) {
		problems.push(
			`${observations.length} geometry measurements for ${totals["state views"]} selected views`,
		);
	}
	if (
		plan.states.length !== totals.states ||
		plan.states.length * plan.views.length !== totals["state views"]
	) {
		problems.push(
			"geometry terminal count does not match selected states and views",
		);
	}
}

async function runChild({
	runner,
	script,
	args,
	expected,
	plan,
	index,
	count,
	port,
}) {
	const shard = `${index}/${count}`;
	const child = spawn(
		process.execPath,
		[script, ...args, `--shard=${shard}`, `--port=${port}`],
		{ stdio: ["ignore", "pipe", "pipe"] },
	);
	const finished = new Promise((resolve) => {
		child.on("error", (error) =>
			console.error(`shard ${shard}: ${error.message}`),
		);
		child.once("close", (code) =>
			resolve(code === null || code < 0 ? RUN_FAILED : code),
		);
	});
	const totals = {};
	const findings = [];
	let observations = [];
	const observationLines = [];
	const listed = runner === "addresses" && args.includes("--list-all");
	function forward(line, print) {
		if (line.startsWith("FOUND ")) findings.push(line.slice("FOUND ".length));
		print(`[${shard}] ${line}`);
	}
	const diagnostics = (async () => {
		for await (const line of createInterface({
			input: child.stderr,
			crlfDelay: Infinity,
		})) {
			forward(line, console.error);
		}
	})();
	const seen = new Set();
	const problems = [];
	let scope =
		runner === "presses" || runner === "motion" ? expected[0] : undefined;
	let summaries = 0;
	let endedOnCounts = false;
	for await (const line of createInterface({
		input: child.stdout,
		crlfDelay: Infinity,
	})) {
		const isAddressRecord =
			runner === "addresses" && line.startsWith(ADDRESS_OBSERVATION);
		if (isAddressRecord) observationLines.push(line);
		if (runner === "geometry" && line.startsWith(GEOMETRY_MEASUREMENT)) {
			observations.push({
				identity: line.slice(GEOMETRY_MEASUREMENT.length),
				status: "measured",
			});
		}
		const heading =
			runner === "addresses"
				? ADDRESS_SCOPE.exec(line)
				: runner === "frames"
					? FRAME_SCOPE.exec(line)
					: null;
		if (heading) {
			if (runner === "addresses" && scope !== undefined)
				problems.push(`repeated address scope ${heading[1]}`);
			scope = heading[1];
		}
		const summary = countsOf(runner, line, scope);
		endedOnCounts = summary !== null;
		if (summary) {
			summaries++;
			const { scope: product, counts } = summary;
			if (!expected.includes(product))
				problems.push(
					`unexpected terminal count for ${product ?? "unnamed product"}`,
				);
			else if (seen.has(product))
				problems.push(`duplicate terminal count for ${product}`);
			else {
				seen.add(product);
				for (const [name, value] of Object.entries(counts))
					totals[name] = (totals[name] ?? 0) + Number(value);
			}
		} else {
			const chips = CHIPS.exec(line);
			if (chips) totals["group chips measured"] = Number(chips[1]);
			else if (!isAddressRecord || listed) forward(line, console.log);
		}
	}
	const [code] = await Promise.all([finished, diagnostics]);
	for (const product of expected) {
		if (!seen.has(product))
			problems.push(`missing terminal count for ${product}`);
	}
	if (endedOnCounts && runner === "addresses") {
		observations = checkAddressObservations(observationLines, plan, {
			exit: code,
			totals,
			problems,
		});
	}
	if (endedOnCounts && runner === "geometry")
		checkGeometryObservations(observations, plan, totals, problems);
	if (
		runner === "addresses" &&
		endedOnCounts &&
		code === 0 &&
		(totals.findings || findings.length)
	) {
		problems.push("exit 0 with address findings");
	}
	if (listed && endedOnCounts && findings.length !== totals.findings) {
		problems.push(
			`${findings.length} finding occurrences for ${totals.findings} terminal findings`,
		);
	}
	for (const problem of problems) console.error(`shard ${shard}: ${problem}`);
	if (code > 1 || !endedOnCounts)
		console.error(
			`shard ${shard}: exit ${code}, ${summaries} count lines${endedOnCounts ? "" : ", missing final count"}`,
		);
	return {
		totals,
		findings,
		observations,
		shard,
		code: (!endedOnCounts || problems.length) && code <= 1 ? RUN_FAILED : code,
	};
}

function rejectRepeatedObservations(results) {
	const owners = new Map();
	for (const result of results) {
		const { shard, observations } = result;
		for (const { identity, status } of observations) {
			const key = JSON.stringify([status, identity]);
			const owner = owners.get(key);
			if (owner === undefined) owners.set(key, shard);
			else if (owner !== shard) {
				console.error(
					`shard ${shard}: observation also credited to shard ${owner} ${identity}`,
				);
				result.code = Math.max(result.code, RUN_FAILED);
			}
		}
	}
}

async function addressKindTotals(results, full, totals) {
	if (!full) {
		if (!totals.kinds) return;
		results.forEach(({ totals: part }, index) => {
			if (part.kinds !== undefined)
				console.log(
					`shard ${index + 1}/${results.length}: ${part.kinds} kinds, grouped output`,
				);
		});
		delete totals.kinds;
		return;
	}
	if (!totals.findings) return;
	const visibility = [];
	const other = new Set();
	for (const finding of results.flatMap((result) => result.findings)) {
		const match = VISIBILITY_FINDING.exec(finding);
		if (!match) {
			other.add(finding);
			continue;
		}
		const [, product, address, width, height, rule, selector, detail] = match;
		visibility.push({
			context: {
				product,
				address,
				width: Number(width),
				height: Number(height),
			},
			finding: { rule, selector, detail: JSON.parse(detail) },
		});
	}
	const { groupFindingKinds } = await import(
		"../addresses/visibility/kinds.mjs"
	);
	const kinds = groupFindingKinds(visibility).length + other.size;
	delete totals.kinds;
	delete totals.findings;
	totals[kinds === 1 ? "unique kind" : "unique kinds"] = kinds;
	const occurrences = results.reduce(
		(sum, result) => sum + result.findings.length,
		0,
	);
	totals[occurrences === 1 ? "finding occurrence" : "finding occurrences"] =
		occurrences;
}

async function runShards(runner, args) {
	const number = flag(args, "shards", ""),
		count = Number(number);
	const port = Number(flag(args, "port", DEFAULT_PORT));
	if (
		!/^[1-9]\d*$/.test(number) ||
		!Number.isInteger(port) ||
		port < 1 ||
		port + count - 1 > MAX_PORT ||
		args.some(
			(arg) =>
				arg === "--port" || arg === "--shards" || /^--shard(?:=|$)/.test(arg),
		)
	) {
		throw new Error(
			`expected --shards=<positive integer> and consecutive ports within 1..${MAX_PORT}`,
		);
	}
	const pass = args.filter((arg) => !/^--(shards|port)=/.test(arg));
	const site =
		pass.find((arg) => !arg.startsWith("--")) ??
		(runner === "addresses" ? "all" : undefined);
	if (!site) throw new Error("expected a site");
	const expected = runner === "frames" ? sitesOf(site, pass) : [site];
	if (!expected.length) throw new Error(`no products selected for ${site}`);
	const script = fileURLToPath(
		new URL(`../${runner}/run.mjs`, import.meta.url),
	);
	const jobs = await Promise.all(
		Array.from({ length: count }, async (_, offset) => {
			const index = offset + 1;
			const selection = [...pass, `--shard=${index}/${count}`];
			const plan =
				runner === "addresses"
					? await planAddresses(site, {
							root: resolve(flag(pass, "root", ROOT)),
							selection,
						})
					: runner === "geometry"
						? await selectGeometry(site, selection)
						: null;
			return {
				runner,
				script,
				args: pass,
				expected,
				plan,
				index,
				count,
				port: port + offset,
			};
		}),
	);
	const results = await Promise.all(jobs.map(runChild));
	rejectRepeatedObservations(results);
	const totals = {};
	let worst = 0,
		completed = 0;
	for (const { totals: part, code } of results) {
		worst = Math.max(worst, code);
		if (code <= 1) completed++;
		for (const [name, value] of Object.entries(part))
			totals[name] = (totals[name] ?? 0) + value;
	}
	if (runner === "addresses")
		await addressKindTotals(results, pass.includes("--list-all"), totals);
	const counts = Object.entries(totals).map(
		([name, value]) => `${value} ${name}`,
	);
	console.log(
		[
			`shards: ${completed}/${count} completed`,
			...counts,
			`exit ${worst}`,
		].join(", "),
	);
	return worst;
}

if (
	process.argv[1] &&
	realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
	try {
		const [runner, ...args] = process.argv.slice(2);
		if (!RUNNERS.includes(runner))
			throw new Error(`expected runner: ${RUNNERS.join(", ")}`);
		process.exitCode = await runShards(runner, args);
	} catch (error) {
		console.error(`shards: ${error.message}`);
		process.exitCode = 2;
	}
