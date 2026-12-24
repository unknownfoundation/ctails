// Open every registered address at both views and drive the product cases in one tab.
// Usage: [<product|all>] [--port=9730] [--root=<folder>] [--shard=i/n] [--list-all]
// The address pilot uses --plan to print the selected visits and actions before launching a browser.
import { readFileSync } from "node:fs";
import { buildCheckContext } from "../../../../../scripts/shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../../../../scripts/shared/config/check-context.mjs";
import "../../../../../scripts/shared/node/require-node-version.mjs";
import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
	readWindowShadowTokens,
	PALETTE_FILES,
} from "../family-rules/read-shadow-tokens.mjs";
import { listProductsInBarOrder } from "../../../../../src/shared/build/places.mjs";
import { browser } from "../browser-session.mjs";
import {
	ROOT,
	RUN_FAILED,
} from "../../../../../scripts/shared/testing/roots.mjs";
import {
	addressIdentity,
	formatAddressObservation,
	planAddresses,
} from "./plan.mjs";
import { stateSelector } from "../selection.mjs";
import { runInterfaceWords, stateWordSummary } from "./interface-words/run.mjs";
import { addressPage } from "./page.mjs";
import { borderGestures } from "../family-rules/border-gestures.mjs";
import { readVisibilityRecords } from "../family-rules/records.mjs";
import {
	registeredViewPlan,
	visitRegisteredViews,
} from "../family-rules/visit.mjs";

const TEXT_PATTERN = /^\d+$/;

const { readFileText, listGeneratedFiles } = buildCheckContext(
	[],
	CHECK_CONTEXT,
);

const DEFAULT_PORT = "9730";
const LAST_PORT = 65535;
const selectObservations = (plan, identities) => {
	if (!identities) return plan;
	const expected = new Set(identities);
	const has = (observation) => expected.has(addressIdentity(observation));
	const observations = plan.observations.filter(has);
	if (observations.length !== expected.size)
		throw new Error("the selected address observations were not planned");
	const visits = plan.visits.filter(
		(visit) => visit.kind !== "interface words" && has(visit),
	);
	const addresses = plan.addresses.filter((address) =>
		visits.some((visit) => visit.address === address.address),
	);
	const registeredVisits = registeredViewPlan(addresses).filter(({ view }) =>
		visits.some(
			({ width, height }) => view.width === width && view.height === height,
		),
	);
	const wordPlan = plan.wordPlan.flatMap((site) => {
		const views = site.views
			.map((view) => ({
				...view,
				visits: view.visits.filter(({ observation }) => has(observation)),
			}))
			.filter(({ visits: viewVisits }) => viewVisits.length);
		if (!views.length) return [];
		return [
			{
				...site,
				views,
				addresses: [
					...new Set(
						views.flatMap(({ visits: viewVisits }) =>
							viewVisits.map(({ address }) => address),
						),
					),
				],
			},
		];
	});
	const groups = plan.groups.flatMap((group) => {
		const cases = group.cases.flatMap((entry) => {
			const steps = entry.steps.filter(({ observation }) => has(observation));
			if (!steps.length) return [];
			if (entry.keepsStepsTogether && steps.length !== entry.steps.length)
				throw new Error(
					"a selected address case requires all of its dependent steps: " +
						entry.name,
				);
			return [{ ...entry, steps }];
		});
		return cases.length ? [{ ...group, cases }] : [];
	});
	return {
		...plan,
		addresses,
		registeredVisits,
		wordPlan,
		groups,
		observations,
		selected: addresses.length,
	};
};

const visitAddresses = async ({
	tab,
	page,
	plan,
	onObservation,
	root,
	report,
	listAll,
}) => {
	if (!plan.addresses.length)
		return { findings: 0, kinds: 0, checked: 0, measured: 0 };
	const records = new Map();
	const gestures = new Map();
	const shadows = readWindowShadowTokens(root, plan.products, {
		readFileText: (path) => readFileSync(path, "utf8"),
		paletteFiles: PALETTE_FILES,
	});
	if (shadows.findings.length) throw new Error(shadows.findings.join("\n"));
	for (const { product, file, address } of plan.addresses) {
		if (!statSync(file, { throwIfNoEntry: false })?.isFile())
			throw new Error(`${address}: missing built page ${file}`);
		if (records.has(product)) continue;
		records.set(product, readVisibilityRecords(root, product));
		const styles = listGeneratedFiles(join(root, "dist", product), (name) =>
			name.endsWith(".css"),
		).map(readFileText);
		gestures.set(product, borderGestures(styles));
	}
	return await visitRegisteredViews({
		tab,
		page,
		addresses: plan.addresses,
		records,
		root,
		shadowColors: shadows.colors,
		gestures,
		visits: plan.registeredVisits,
		report,
		listAll,
		onObservation,
	});
};

const runSteps = async (
	page,
	{ origin, view, name, steps },
	{ printObservation, complete, report },
) => {
	let current = view;
	let prepared;
	try {
		for (const { view: requested, run, observation } of steps) {
			printObservation("attempted", observation);
			try {
				if (
					requested.width !== current.width ||
					requested.height !== current.height ||
					requested.mobile !== current.mobile
				) {
					current = requested;
					await page.setViewport(current);
				}
				prepared = await run(prepared);
				page.clean();
				complete(observation, { reachedAddress: page.address });
			} catch (error) {
				const reached = page.address ?? origin.address;
				complete(observation, {
					status: "failed",
					reachedAddress: reached,
					observedWidth: current.width,
					observedHeight: current.height,
				});
				report(
					`${origin.product} ${reached} ${current.width}x${current.height} address case ${name}: ${error.message}`,
				);
				break;
			}
		}
	} finally {
		if (current !== view) await page.setViewport(view);
	}
};

const runActions = async (
	page,
	{ groups, complete, printObservation, report },
) => {
	const checked = new Map();
	let skipped = 0;
	for (const { origin, view, cases } of groups) {
		await page.setViewport(view);
		for (const { name, steps, skip } of cases) {
			if (skip) {
				skipped++;
				process.stdout.write(`SKIP ${name}: ${skip}\n`);
				continue;
			}
			checked.set(origin.product, (checked.get(origin.product) ?? 0) + 1);
			await runSteps(
				page,
				{ origin, view, name, steps },
				{ printObservation, complete, report },
			);
		}
	}
	return { checked, skipped };
};

export const runAddressCases = async (args, identities) => {
	let port, root, selection, listAll, plansOnly, scope;
	try {
		const {
			positionals: [product = "all", extra],
			values,
		} = parseArgs({
			args,
			allowPositionals: true,
			options: {
				port: { type: "string", default: DEFAULT_PORT },
				root: { type: "string", default: ROOT },
				shard: { type: "string" },
				"list-all": { type: "boolean", default: false },
				plan: { type: "boolean", default: false },
			},
		});
		listAll = values["list-all"];
		plansOnly = values.plan;
		if (
			extra ||
			(product !== "all" && !listProductsInBarOrder().includes(product))
		) {
			throw new Error(
				`choose all or one of ${listProductsInBarOrder().join(", ")}`,
			);
		}
		scope = product;
		port = Number(values.port);
		if (!TEXT_PATTERN.test(values.port) || port < 1 || port > LAST_PORT)
			throw new Error(`invalid debugging port ${values.port}`);
		root = resolve(values.root);
		selection = values.shard !== undefined ? [`--shard=${values.shard}`] : [];
		stateSelector(selection);
	} catch (error) {
		process.stderr.write(`built-addresses: ${error.message}\n`);
		return 2;
	}

	const printObservation = (status, observation, extra = {}) => {
		if (listAll || plansOnly || selection.length)
			process.stdout.write(
				`${formatAddressObservation(status, observation, extra)}\n`,
			);
	};

	const printPlan = (plan) => {
		for (const { reason, ...observation } of plan.observations) {
			printObservation("planned", observation);
			if (reason) printObservation("due", observation, { reason });
		}
	};

	const showPlan = async () => {
		try {
			const plan = await planAddresses(scope, { root, selection });
			printPlan(plan);
			process.stdout.write(
				`built-addresses plan: ${scope}, ${plan.selected} addresses, ${plan.visits.length} required visit observations\n`,
			);
			return 0;
		} catch (error) {
			process.stderr.write(`built-addresses plan: ${error.message}\n`);
			return 2;
		}
	};

	const started = performance.now();
	let reported = 0;
	const report = (message) => {
		reported++;
		process.stderr.write(`FOUND ${message}\n`);
	};

	const recordObservations = (observations) => {
		const remaining = new Map(
			observations
				.filter((row) => !row.reason)
				.map((row) => [addressIdentity(row), row]),
		);
		const complete = (observation, { status = "measured", ...extra } = {}) => {
			const key = addressIdentity(observation);
			const planned = remaining.get(key);
			if (!remaining.delete(key)) {
				report(`built-addresses: duplicate or unexpected observation ${key}`);
				return;
			}
			printObservation(status, planned, extra);
		};
		const finish = () => {
			for (const observation of remaining.values()) {
				printObservation("missing", observation);
				report(
					`built-addresses: missing observation ${addressIdentity(observation)}`,
				);
			}
		};
		return { complete, finish };
	};

	const runAddresses = async () => {
		let tab;
		try {
			tab = await browser(port, { steady: true, watchConsole: true });
			const page = addressPage(tab);
			const fullPlan = await planAddresses(scope, {
				root,
				selection,
				tab,
				page,
			});
			const plan = selectObservations(fullPlan, identities);
			printPlan(plan);
			const { complete, finish } = recordObservations(plan.observations);
			const words = await runInterfaceWords({
				root,
				plan: plan.wordPlan,
				tab,
				report,
				onObservation: complete,
			});
			process.stdout.write(`${stateWordSummary(words)}\n`);
			const views = await visitAddresses({
				tab,
				page,
				plan,
				onObservation: complete,
				root,
				report,
				listAll,
			});
			const { checked, skipped } = await runActions(page, {
				groups: plan.groups,
				complete,
				printObservation,
				report,
			});
			finish();
			if (plan.soup !== undefined)
				process.stdout.write(
					`built-addresses: ${checked.get("cloudsoup") ?? 0} Cloud Soup cases checked\n`,
				);

			// The grouped visitor reports one line per kind, while listed output names each occurrence.
			const extras = reported - (listAll ? views.findings : views.kinds);
			const kinds = views.kinds + extras;
			const findings = views.findings + extras;
			process.stdout.write(`built-addresses scope: ${scope}\n`);
			process.stdout.write(
				`built-addresses: ${plan.selected} addresses selected, ${views.checked} views checked, ${views.measured} views measured, ${checked.get("cloudforest") ?? 0} Forest cases checked, ${checked.get("cloudballoon") ?? 0} Balloon cases checked, ${skipped} skipped, ${kinds} kinds, ${findings} findings in ${Math.round(performance.now() - started)} ms\n`,
			);
			return reported ? 1 : 0;
		} catch (error) {
			report(`built-addresses browser run: ${error.message}`);
			return RUN_FAILED;
		} finally {
			if (tab) await tab.close();
		}
	};

	return await (plansOnly ? showPlan() : runAddresses());
};

if (import.meta.main) {
	process.exitCode = await runAddressCases(process.argv.slice(2));
}
