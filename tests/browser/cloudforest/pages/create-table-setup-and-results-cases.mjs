import assert from "node:assert/strict";
import { basename } from "node:path";
import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import { startGame } from "../support/live-table.mjs";
import { forestBuildIndex, forestOrigin } from "../support/table-page.mjs";
import { widenCornerRanks } from "../support/widen-corner-ranks.mjs";

const prepareCreateFitsSinglePlateCase = ({
	liveBindings,
	heights,
	readTable,
	plateMeasurements,
	open,
	gameAddresses,
	caseHowWorksWhatWhichPattern,
	corners,
	casePlaceLeaderLeadsPattern,
}) => {
	const createFitsSinglePlateCase =
		({ game, width }) =>
		async () => {
			await startGame(liveBindings.page, {
				game,
				seats: 1,
				width,
				height: heights[width],
				seed: 11,
			});
			const plates = await readTable(plateMeasurements);
			assert.equal(plates.length, 1);
			assert.deepEqual(plates[0].faults, []);
		};
	const createUsesSetupModeQuestionActionCase =
		({ width }) =>
		async () => {
			for (const [query, label] of [
				["?screen=table&game=last-card&state=question", "Choose"],
				["?screen=table&game=last-card&state=question&answers=aloud", "Say"],
			]) {
				await open(query, width);
				assert.equal(
					await liveBindings.page.js(
						"document.querySelector('.question-actions button').innerText.trim()",
					),
					label,
				);
			}
		};
	const createKeepsQuestionKindsOffFlashBoardCase =
		({ width }) =>
		async () => {
			await open(gameAddresses[3], width);
			const text = await liveBindings.page.js(
				"document.querySelector('.flash-board').innerText",
			);
			assert.ok(text);
			assert.doesNotMatch(text, caseHowWorksWhatWhichPattern);
		};
	const createExposesWidestRankSuitCase =
		({ query, width }) =>
		async () => {
			await open(query, width);
			for (const rank of ["10", "+2", "-1"]) {
				await readTable(widenCornerRanks, rank);
				await liveBindings.page.settle();
				const marks = await readTable(corners);
				assert.ok(marks.length);
				assert.deepEqual(
					marks.filter((mark) => mark.covered),
					[],
					`${rank} and its suit are within the exposed strip`,
				);
			}
		};
	const createShowsSuitHeadingFourKeysFooterCase =
		({ width }) =>
		async () => {
			await open("?screen=table&game=last-card&state=suit-choice", width);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#name-suit-heading').getBoundingClientRect().height>2",
				),
				true,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelectorAll('.name-suit .dialog-sheet-actions [data-suit]').length",
				),
				4,
			);
		};
	const createGivesSoloPlayerHeadlineSeparateScoreCase =
		({ width }) =>
		async () => {
			await open(
				"?screen=end&game=ladder&seats=1&finish=early&places=one-player",
				width,
			);
			assert.ok(
				await liveBindings.page.js(
					"document.querySelector('.end-winner').innerText.trim()",
				),
			);
			assert.doesNotMatch(
				await liveBindings.page.js(
					"document.querySelector('.end-owl').innerText",
				),
				casePlaceLeaderLeadsPattern,
			);
			assert.ok(
				await liveBindings.page.js(
					"document.querySelector('.end-seat-score').getBoundingClientRect().bottom<=document.querySelector('.end-seat-totals').getBoundingClientRect().top+1",
				),
			);
		};
	return {
		createFitsSinglePlateCase,
		createUsesSetupModeQuestionActionCase,
		createKeepsQuestionKindsOffFlashBoardCase,
		createExposesWidestRankSuitCase,
		createShowsSuitHeadingFourKeysFooterCase,
		createGivesSoloPlayerHeadlineSeparateScoreCase,
	};
};

const prepareCreateStartsReplacementGotDismissesStorageNoticeCase = ({
	open,
	liveBindings,
	readTable,
	waitForNoticeDismissal,
}) => {
	const createStartsReplacementGotDismissesStorageNoticeCase =
		({ width }) =>
		async () => {
			await open(
				"?screen=table&game=ladder&state=your-turn&notice=progress-lost",
				width,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#table').dataset.game",
				),
				"ladder",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.page-notice:popover-open .notice-words').textContent",
				),
				"Your saved game couldn’t be restored, so a new one starts.",
			);
			await open("?screen=home&notice=storage-unavailable", width);
			assert.ok(
				await liveBindings.page.press(
					"document.querySelector('[data-notice-acknowledge]')",
				),
			);
			assert.ok(await readTable(waitForNoticeDismissal));
		};
	const createRetriesFailedTablePartPointerOverCase =
		({ width }) =>
		async () => {
			await open("?screen=setup&step=game&game=last-card&seats=2", width);
			await liveBindings.page.send("Network.enable");
			const tablePart = basename(
				findScriptAddress(new URL("parts/table.js", forestBuildIndex)),
			);
			await liveBindings.page.send("Network.setBlockedURLs", {
				urls: [`*/parts/${tablePart}`],
			});
			try {
				assert.ok(
					await liveBindings.page.press("document.querySelector('#start')"),
				);
				assert.ok(
					await readTable(async () => {
						for (let attempt = 0; attempt < 50; attempt++) {
							if (
								document.querySelector("#set:modal .page-notice:popover-open")
							)
								return true;
							await new Promise((done) => setTimeout(done, 30));
						}
						return false;
					}),
				);
			} finally {
				await liveBindings.page.send("Network.setBlockedURLs", { urls: [] });
			}
			const hit = await readTable(async () => {
				const button = document.querySelector("[data-notice-retry]");
				await Promise.all(
					button
						.closest(".page-notice")
						.getAnimations()
						.map((animation) => animation.finished),
				);
				const {
					x,
					y,
					width: measuredWidth,
					height,
				} = button.getBoundingClientRect();
				return button.contains(
					document.elementFromPoint(x + measuredWidth / 2, y + height / 2),
				);
			});
			assert.equal(hit, true);
			assert.ok(
				await liveBindings.page.press(
					"document.querySelector('[data-notice-retry]')",
				),
			);
			assert.ok(
				await readTable(async () => {
					for (let attempt = 0; attempt < 50; attempt++) {
						if (
							document.querySelector("#table").dataset.game === "last-card" &&
							!document.querySelector("#set").open &&
							!document.querySelector(".page-notice:popover-open")
						)
							return true;
						await new Promise((done) => setTimeout(done, 30));
					}
					return false;
				}),
			);
		};
	return {
		createStartsReplacementGotDismissesStorageNoticeCase,
		createRetriesFailedTablePartPointerOverCase,
	};
};

const prepareCreateShowsDismissesBalloonStorageNoticeCase = ({
	liveBindings,
	balloonIndex,
	heights,
	readTable,
	waitForNoticeDismissal,
	open,
	caseThenStartPattern,
}) => {
	const createShowsDismissesBalloonSStorageNoticeCase =
		({ width }) =>
		async () => {
			const refusal = await liveBindings.page.send(
				"Page.addScriptToEvaluateOnNewDocument",
				{
					source:
						"Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Storage denied','SecurityError')}})",
				},
			);
			try {
				assert.ok(
					await liveBindings.page.load(balloonIndex.href, {
						width,
						height: heights[width],
						wait: 300,
						origin: forestOrigin,
					}),
				);
			} finally {
				await liveBindings.page.send(
					"Page.removeScriptToEvaluateOnNewDocument",
					{
						identifier: refusal.identifier,
					},
				);
			}
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.page-notice:popover-open .notice-words').textContent",
				),
				"This browser won’t keep the questions you answered right, so each visit starts over.",
			);
			assert.ok(
				await liveBindings.page.press(
					"document.querySelector('[data-notice-acknowledge]')",
				),
			);
			assert.ok(await readTable(waitForNoticeDismissal));
		};
	const createNamesStartActionOnceSetupPromptCase =
		({ width }) =>
		async () => {
			await open("?screen=setup&step=game&game=last-card", width);
			const label = await liveBindings.page.js(
				"document.querySelector('#set').innerText",
			);
			assert.equal((label.match(/Set the table/gi) ?? []).length, 1);
			assert.doesNotMatch(label, caseThenStartPattern);
		};
	return {
		createShowsDismissesBalloonSStorageNoticeCase,
		createNamesStartActionOnceSetupPromptCase,
	};
};

export const createTableSetupAndResultsCases = ({
	heights,
	readTable,
	plateMeasurements,
	open,
	gameAddresses,
	howWorksWhatWhichPattern: caseHowWorksWhatWhichPattern,
	corners,
	placeLeaderLeadsPattern: casePlaceLeaderLeadsPattern,
	waitForNoticeDismissal,
	balloonIndex,
	thenStartPattern: caseThenStartPattern,
	liveBindings,
}) => {
	const {
		createFitsSinglePlateCase,
		createUsesSetupModeQuestionActionCase,
		createKeepsQuestionKindsOffFlashBoardCase,
		createExposesWidestRankSuitCase,
		createShowsSuitHeadingFourKeysFooterCase,
		createGivesSoloPlayerHeadlineSeparateScoreCase,
	} = prepareCreateFitsSinglePlateCase({
		liveBindings,
		heights,
		readTable,
		plateMeasurements,
		open,
		gameAddresses,
		caseHowWorksWhatWhichPattern,
		corners,
		casePlaceLeaderLeadsPattern,
	});
	const {
		createStartsReplacementGotDismissesStorageNoticeCase,
		createRetriesFailedTablePartPointerOverCase,
	} = prepareCreateStartsReplacementGotDismissesStorageNoticeCase({
		open,
		liveBindings,
		readTable,
		waitForNoticeDismissal,
	});
	const {
		createShowsDismissesBalloonSStorageNoticeCase,
		createNamesStartActionOnceSetupPromptCase,
	} = prepareCreateShowsDismissesBalloonStorageNoticeCase({
		liveBindings,
		balloonIndex,
		heights,
		readTable,
		waitForNoticeDismissal,
		open,
		caseThenStartPattern,
	});
	return {
		createFitsSinglePlateCase,
		createUsesSetupModeQuestionActionCase,
		createKeepsQuestionKindsOffFlashBoardCase,
		createExposesWidestRankSuitCase,
		createShowsSuitHeadingFourKeysFooterCase,
		createGivesSoloPlayerHeadlineSeparateScoreCase,
		createStartsReplacementGotDismissesStorageNoticeCase,
		createRetriesFailedTablePartPointerOverCase,
		createShowsDismissesBalloonSStorageNoticeCase,
		createNamesStartActionOnceSetupPromptCase,
	};
};
