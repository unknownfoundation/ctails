// Drive the built Forest table through the play, focus and saved-game contracts.

import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";

import assert from "node:assert/strict";

import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { ruleBook } from "../../../../src/cloudforest/build/content/page-data.mjs";

import { forestWindowCases } from "../../shared/support/windows.mjs";

import { registerSuitPauseAndSaveCases } from "./register-suit-pause-and-save-cases.mjs";
import { registerCardTransferCases } from "./register-card-transfer-cases.mjs";
import { registerPausedDeckAndSetupCases } from "./register-paused-deck-and-setup-cases.mjs";
import { registerRetryVerdictAndLogoCases } from "./register-retry-verdict-and-logo-cases.mjs";
import { registerCreatureAndStoreCases } from "./register-creature-and-store-cases.mjs";
import { registerInterruptionSourceAndEndingCases } from "./register-interruption-source-and-ending-cases.mjs";
import { registerEndingAndLadderCases } from "./register-ending-and-ladder-cases.mjs";
import { registerSetupActorAndHandCases } from "./register-setup-actor-and-hand-cases.mjs";
import { registerDealAndFocusCases } from "./register-deal-and-focus-cases.mjs";
import { registerFlashAndLadderLayoutCases } from "./register-flash-and-ladder-layout-cases.mjs";
import { registerQuestionClockAndCaptionCases } from "./register-question-clock-and-caption-cases.mjs";
import { registerSetupAndAddressCases } from "./register-setup-and-address-cases.mjs";

import { forestPage } from "./forest-page-actions.mjs";

import { forestEngine } from "./forest-ending-proof.mjs";

import { PHONE_VIEWPORT } from "./forest-case-values.mjs";

startPageInputs();

const SHORTEST_FLASH_ANSWER_SECONDS = Math.min(
	...ruleBook.shared.timer.choices,
);
const MILLISECONDS_PER_SECOND = 1000;
const SHORTEST_FLASH_ANSWER_MS =
	SHORTEST_FLASH_ANSWER_SECONDS * MILLISECONDS_PER_SECOND;

const assertFocus = async (page, selector) => {
	assert.ok(
		await page.read(
			(targetSelector) =>
				document.activeElement === document.querySelector(targetSelector),
			selector,
		),
		`Expected focus at ${selector}`,
	);
};

const _nextHandOrPlaces = (hand, key) => {
	return document.querySelector("main").dataset.screen === "end"
		? Boolean(document.querySelector("#end .end-seat-score"))
		: document.querySelector("#question-window").hidden &&
				Boolean(
					localStorage.getItem(key) &&
						document.querySelector(hand)?.closest("ul").inert === false,
				);
};

export const finalEnginePosition = (before, action) => {
	const engine = forestEngine(before.game);
	const { table } = engine.applyTableAction(before, {
		...action,
		tableId: before.tableId,
		revision: before.revision,
		now: before.runningSince ?? 0,
	});
	assert.equal(
		table.revision,
		before.revision + 1,
		"the engine accepted the last press",
	);
	assert.ok(table.report, "the last press ends the engine table");
	return table;
};

const assertEnding = async ({ page, before, action, names }) => {
	const table = finalEnginePosition(before, action);
	const actual = await page.read(() => ({
		seats: [...document.querySelectorAll("#end .end-seat")].map((row) => ({
			id: row.dataset.seat,
			place: Number(row.dataset.place),
			animal: row.dataset.animal,
			name: row.querySelector(".end-seat-name").textContent,
			score: Number(row.dataset.score),
			right: Number(row.dataset.right),
		})),
		scores: [...document.querySelectorAll("#end .end-seat-score")].map(
			(row) => row.textContent,
		),
		rights: [...document.querySelectorAll("#end .end-seat-right")].map(
			(row) => row.textContent,
		),
		misses: [...document.querySelectorAll("#end .end-miss")].map((row) => ({
			id: row.dataset.card,
			seat: row.dataset.seat,
		})),
	}));
	assert.deepEqual(
		actual.seats,
		table.report.places.map(({ seat, place, keys }) => ({
			id: seat,
			place,
			animal: table.seats.find((row) => row.id === seat).animals[0],
			name: names[seat],
			score: keys[0],
			right: table.results.filter(
				(row) => row.seat === seat && row.outcome === "right",
			).length,
		})),
	);
	for (const [index, row] of actual.seats.entries()) {
		assert.ok(
			actual.scores[index].split(" ").includes(String(row.score)),
			actual.scores[index],
		);
		assert.equal(actual.rights[index], `${row.right} right`);
	}
	assert.deepEqual(
		actual.misses,
		table.report.misses.map(({ id, seat }) => ({ id, seat })),
	);
};

export const forestCases = (tab, { built, browserTab }) => {
	const page = forestPage(tab, built);
	const cases = [];
	const testAtViews = ({ name, views, run, options: { prepare } = {} }) => {
		const steps = views.map((view, index) => ({
			view,
			async run(prepared) {
				const context = index === 0 && prepare ? await prepare() : prepared;
				await run(view, context);
				return context;
			},
		}));
		cases.push({ name, steps, keepsStepsTogether: Boolean(prepare) });
	};
	const test = (name, run) => {
		testAtViews({ name, views: [PHONE_VIEWPORT], run });
	};

	registerSuitPauseAndSaveCases({ testAtViews, page });

	registerCardTransferCases({ testAtViews, page });

	registerPausedDeckAndSetupCases({ testAtViews, browserTab, page, test });

	registerRetryVerdictAndLogoCases({ built, page, testAtViews });

	registerCreatureAndStoreCases({ testAtViews, page });

	const { inFirstScreen } = registerInterruptionSourceAndEndingCases({
		testAtViews,
		page,
	});

	registerEndingAndLadderCases({
		testAtViews,
		page,
		inFirstScreen,
		test,
		assertFocus,
	});

	registerSetupActorAndHandCases({ testAtViews, page, test });

	registerDealAndFocusCases({ test, page, testAtViews });

	registerFlashAndLadderLayoutCases({ testAtViews, page });

	registerQuestionClockAndCaptionCases({
		testAtViews,
		page,
		assertEnding,
		test,
		shortestFlashAnswerSeconds: SHORTEST_FLASH_ANSWER_SECONDS,
		shortestFlashAnswerMs: SHORTEST_FLASH_ANSWER_MS,
		assertFocus,
	});

	registerSetupAndAddressCases({
		testAtViews,
		page,
		inFirstScreen,
		test,
		assertFocus,
	});

	forestWindowCases({ test, testAtViews, page, tab, built });
	return cases;
};

const _pageAddress = (built) => {
	return pathToFileURL(join(built, "index.html")).href;
};
