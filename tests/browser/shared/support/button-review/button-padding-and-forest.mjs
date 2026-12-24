// Judge the button registry, all four rules readings and the opening deals at both review widths.
// The output folder must be Git-ignored scratch.
import { REPOSITORY_SCRATCH } from "../../../../../scripts/shared/config/repository-scratch.mjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isIgnoredScratch } from "../../../../../scripts/shared/repository/repository-scratch.mjs";
import {
	flag,
	knownAs,
	ROOT,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { sleep } from "../browser-session.mjs";
import {
	browserCall,
	openReview,
	reviewViews,
	VIEWS,
	withReviewBrowser,
	DEFAULT_ORIGIN,
} from "./review-views.mjs";
import { observeRules, watchDeal } from "./forest-observations.mjs";

const ROOT_ORIGIN_PLANT_BT_PATTERN =
	/^(?:--root=.+|--origin=.+|--plant=(?:BT\.01|RP\.0[1-4]|DL\.01))$/;

const FOREST = "cloudforest/index.html";
const RULES = [
	["last-card", "?screen=rules"],
	["ladder", "?game=ladder&state=choose"],
	["collect", "?game=collect&screen=rules"],
	["flash", "?game=flash&state=pick&seats=4"],
];
const DEAL_SEED = 17;
const DEAL_GAMES = ["last-card", "ladder", "collect"];
const SEAT_COUNTS = [2, 3];
const MIN_PADDING = { top: 8, right: 16, bottom: 8, left: 16 };
const EPSILON = 1;
const MAX_PRINTED_PADDING_FAILURES = 10;
const POLL_LIMIT = 180;
const POLL_STEP = 60;

const belowMinimum = (row) => {
	return Object.entries(MIN_PADDING).some(
		([side, minimum]) => !(row.padding[side] >= minimum),
	);
};

const dealViolations = (deal, seats) => {
	const within = (point, box) =>
		point &&
		box?.width > 0 &&
		box.height > 0 &&
		point.x >= box.x - EPSILON &&
		point.x <= box.x + box.width + EPSILON &&
		point.y >= box.y - EPSILON &&
		point.y <= box.y + box.height + EPSILON;
	const bySeat = new Map(deal.hands.map(({ seat, cards }) => [seat, cards]));
	const expected = [...bySeat.values()].flat().sort();
	const actual = deal.flights.map((row) => row.id).sort();
	const problems = [];
	if (
		deal.hands.length !== seats ||
		expected.length === 0 ||
		expected.join() !== actual.join()
	) {
		problems.push(
			"expected " +
				seats +
				" occupied seats and one flight for each dealt card",
		);
	}
	for (const flight of deal.flights) {
		const { id, seat, path, origin, end, target, timing } = flight;
		const airborne = path.filter((point) => point.time >= 0);
		if (!(bySeat.get(seat)?.includes(id) && within(end, target)))
			problems.push(`${id} lands outside its occupied hand`);
		if (!within(path[0], origin))
			problems.push(`${id} starts outside the deck`);
		if (
			airborne.length < 2 ||
			!airborne.some((point) => point.time >= timing.duration / 2)
		) {
			problems.push(`${id} has no recorded travel`);
			continue;
		}
		const start = {
			x: origin.x + origin.width / 2,
			y: origin.y + origin.height / 2,
		};
		const x = end.x - start.x,
			y = end.y - start.y;
		const length = Math.hypot(x, y);
		let farthest = 0;
		for (const point of airborne) {
			const travelled =
				((point.x - start.x) * x + (point.y - start.y) * y) / length;
			const offset =
				Math.abs((point.x - start.x) * y - (point.y - start.y) * x) / length;
			if (
				!(
					offset <= EPSILON &&
					travelled >= farthest - EPSILON &&
					travelled <= length + EPSILON
				)
			) {
				problems.push(`${id} strays from its path to the occupied hand`);
				break;
			}
			farthest = Math.max(travelled, farthest);
		}
	}
	return problems;
};

const until = async (tab, expression) => {
	for (let attempt = 0; attempt < POLL_LIMIT; attempt++) {
		const result = await tab.js(expression);
		if (result) return result;
		await sleep(POLL_STEP);
	}
	throw new Error(`timed out waiting for ${expression}`);
};

const label = (row) => {
	return `${knownAs(row)} at ${row.width}px`;
};

const assertRegistry = (registry, views) => {
	const identities = (rows) => rows.map(label).sort();
	assert.deepEqual(
		identities(registry.views),
		identities(views),
		"every registered view has a measured row count",
	);
	assert.deepEqual(registry.failures, []);
	const counts = new Map(registry.views.map((view) => [label(view), 0]));
	for (const row of registry.rows) {
		assert.ok(
			counts.has(label(row)) &&
				row.words &&
				row.button &&
				Object.keys(MIN_PADDING).every(
					(side) =>
						Number.isFinite(row.padding[side]) &&
						row.rules[side]?.[0]?.selector,
				),
			label(row),
		);
		counts.set(label(row), counts.get(label(row)) + 1);
	}
	assert.ok(registry.rows.length);
	for (const view of registry.views)
		assert.equal(counts.get(label(view)), view.buttons, label(view));
};

const readRules = async ({ tab, view, origin, plant }) => {
	await openReview(tab, view, origin);
	if (view.state.includes("&state=")) {
		await tab.press("document.querySelector('#rules-open')");
		await until(tab, "document.querySelector('#rules').open");
	}
	if (plant === "RP.01")
		await tab.js(
			"document.querySelector('.rule-picture .card').style.background = 'transparent'",
		);
	if (plant === "RP.02")
		await tab.js(
			"document.querySelector('.rule-picture > svg').style.blockSize = '1px'",
		);
	if (plant === "RP.03")
		await tab.js(
			"document.querySelector('.rule-picture').style.boxShadow = '0 0 2px red'",
		);
	if (plant === "RP.04")
		await tab.js(
			"document.querySelector('.rule-picture').parentElement.style.listStyleType = 'disc'; document.querySelector('.rule-picture').parentElement.style.display = 'list-item'",
		);
	const rules = await tab.js(browserCall(observeRules));
	if (!rules) throw new Error(`could not read rules for ${label(view)}`);
	return rules;
};

const ruleViolations = (rules) => {
	const { rows, faces, decks, plates, shadows } = rules;
	const pictures = rows.filter((row) => row.pictured);
	return {
		"RP.01":
			faces.length === 0 ||
			faces.some((face) => !(face.face && face.index && face.art)),
		"RP.02":
			pictures.length === 0 ||
			pictures.some((row) => row.height < row.lineHeight * 2 - EPSILON) ||
			decks.length === 0 ||
			decks.some((deck) => !(deck.painted && deck.layered)),
		"RP.03": plates !== 0 || shadows !== 0,
		"RP.04":
			!rows.some((row) => !row.pictured) ||
			rows.some((row) => row.pictured === row.bullet),
	};
};

const checkButtonPadding = (registry, root, check) => {
	check(
		"BT.01",
		"the registry records every rendered text button and its rules",
		() => assertRegistry(registry, reviewViews(root)),
	);
	check(
		"BT.03",
		"no registered text button has padding below the minimum",
		() => {
			const failures = registry.rows.filter(belowMinimum);
			assert.equal(
				failures.length,
				0,
				failures
					.slice(0, MAX_PRINTED_PADDING_FAILURES)
					.map(
						(row) =>
							`${label(row)} ${row.words} ${JSON.stringify(row.padding)}`,
					)
					.join("\n"),
			);
		},
	);
	for (const [, width] of VIEWS)
		check(
			"BT.04",
			`Retry missed and Start new keep their padding at ${width}px`,
			() => {
				const actions = registry.rows.filter(
					(row) =>
						row.site === "cloudballoon" &&
						row.state === "?state=end" &&
						row.width === width &&
						["Retry missed", "Start new"].includes(row.words),
				);
				assert.deepEqual(
					actions.filter((row) => !belowMinimum(row)).map((row) => row.words),
					["Retry missed", "Start new"],
				);
			},
		);
};

const makeForestView = (state, width, height) => {
	return { site: "cloudforest", page: FOREST, state, width, height };
};

const checkForestRules = async (
	tab,
	{ width, height, origin, plant },
	check,
) => {
	for (const [game, play] of RULES)
		for (const state of [`?rules=${game}`, play]) {
			const view = makeForestView(state, width, height);
			const violations = ruleViolations(
				await readRules({ tab, view, origin, plant }),
			);
			for (const [id, violated] of Object.entries(violations)) {
				check(id, `rules at ${label(view)}`, () =>
					assert.equal(violated, false),
				);
			}
		}
};

const readOpeningDeals = async (
	tab,
	{ width, height, origin, plant },
	check,
) => {
	const deals = [];
	for (const game of DEAL_GAMES)
		for (const seats of SEAT_COUNTS) {
			const state = `?step=3&game=${game}&seats=${seats}`;
			const view = makeForestView(state, width, height);
			await openReview(tab, view, origin);
			await tab.js(
				browserCall(watchDeal, { plant: plant === "DL.01", seed: DEAL_SEED }),
			);
			await tab.press("document.querySelector('#start')");
			const deal = await until(tab, "window.openingDeal()");
			check(
				"DL.01",
				`all cards fly to occupied hands at ${label(view)}`,
				() => {
					assert.deepEqual(dealViolations(deal, seats), []);
				},
			);
			deals.push({ ...view, ...deal });
		}
	return deals;
};

const measureButtonPaddingAndDeal = async (args) => {
	const positional = args.filter((arg) => !arg.startsWith("--"));
	const [output] = positional;
	if (
		positional.length !== 1 ||
		args.some(
			(arg) => arg.startsWith("--") && !ROOT_ORIGIN_PLANT_BT_PATTERN.test(arg),
		)
	)
		throw new Error(
			"usage: node tests/browser/shared/support/button-review/button-padding-and-forest.mjs <output folder> [--root=<site workspace>] [--origin=<review base URL>] [--plant=<case>]",
		);
	const root = resolve(flag(args, "root", ROOT));
	if (!isIgnoredScratch(root, output, REPOSITORY_SCRATCH))
		throw new Error(`output must be Git-ignored scratch: ${output}`);
	const origin = flag(args, "origin", DEFAULT_ORIGIN);
	const plant = flag(args, "plant", "");
	const registry = JSON.parse(
		readFileSync(join(output, "button-registry.json"), "utf8"),
	);
	if (plant === "BT.01") registry.views.pop();
	let passed = 0,
		failed = 0;
	const check = (id, title, action) => {
		try {
			action();
			passed++;
			process.stdout.write(`ok ${id} ${title}\n`);
		} catch (error) {
			failed++;
			process.stderr.write(`not ok ${id} ${title} — ${error.message}\n`);
		}
	};
	checkButtonPadding(registry, root, check);
	const deals = [];
	await withReviewBrowser(async (tab) => {
		for (const [, width, height] of VIEWS) {
			const view = { width, height, origin, plant };
			await checkForestRules(tab, view, check);
			deals.push(...(await readOpeningDeals(tab, view, check)));
		}
	});

	mkdirSync(output, { recursive: true });
	writeFileSync(
		join(output, "opening-deal-paths.json"),
		`${JSON.stringify(deals, null, 2)}\n`,
	);
	process.stdout.write(
		`button-padding-and-forest: ${passed + failed} cases, ${passed} passed, ${failed} failed\n`,
	);
	if (failed) process.exitCode = 1;
};

if (
	process.argv[1] &&
	fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
	await measureButtonPaddingAndDeal(process.argv.slice(2)).catch((error) => {
		process.stderr.write(`button-padding-and-forest: ${error.message}\n`);
		process.exitCode = 2;
	});
}
