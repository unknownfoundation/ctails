import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { tableWithSeats } from "../support/table-page.mjs";

const registerFitsSinglePlateCases = ({
	width,
	createFitsSinglePlateCase,
	gameAddresses,
	open,
	readTable,
	plateMeasurements,
	speechStates,
	speech,
	caseInitialCapitalPattern,
}) => {
	for (const game of ["ladder", "flash"])
		test(
			`fits a single ${game} plate at ${width}`,
			createFitsSinglePlateCase({ game, width }),
		);
	for (const game of gameAddresses)
		for (const observedSeats of [2, 3, 4]) {
			test(
				"keeps names whole and plate slots separate at " +
					[width, game, observedSeats].join(" "),
				async () => {
					await open(tableWithSeats(game, observedSeats), width);
					const plates = await readTable(plateMeasurements);
					assert.equal(plates.length, observedSeats);
					assert.deepEqual(
						plates.flatMap((p) => [...p.broken, ...p.faults]),
						[],
					);
					if (width === 1440 && game.includes("ladder"))
						assert.equal(new Set(plates.map((p) => p.lines)).size, 1);
				},
			);
		}
	for (const observedSeats of [2, 3, 4])
		test(
			"shares each plate size with Flash, keeps its end plates on the axis and shares each clear place at " +
				width +
				" seats " +
				observedSeats,
			async () => {
				await open(tableWithSeats(gameAddresses[0], observedSeats), width);
				const reference = await readTable(plateMeasurements);
				await open(tableWithSeats(gameAddresses[3], observedSeats), width);
				const flash = await readTable(plateMeasurements);
				assert.equal(flash.length, observedSeats);
				for (const [index, plate] of flash.entries()) {
					const [x, y, w, h] = reference[index].box;
					assert.deepEqual(plate.box.slice(2), [w, h]);
					if (width === 1440 && ["top", "bottom"].includes(plate.at)) {
						assert.ok(
							Math.abs(plate.box[0] + w / 2 - width / 2) <= 1,
							`${plate.at} end plate on the axis ${plate.box}`,
						);
					} else if (width === 1440) {
						const fits = await readTable(
							([leftEdge, topEdge, boxWidth, boxHeight]) => {
								const b = document
									.querySelector(".flash-board")
									.getBoundingClientRect();
								return (
									Math.hypot(
										Math.max(
											b.left - leftEdge - boxWidth,
											leftEdge - b.right,
											0,
										),
										Math.max(
											b.top - topEdge - boxHeight,
											topEdge - b.bottom,
											0,
										),
									) >= 16
								);
							},
							[x, y, w, h],
						);
						if (fits) assert.deepEqual(plate.box, [x, y, w, h]);
					}
				}
			},
		);
	for (const query of speechStates)
		test(
			"speaks once with its address after the portrait at " +
				width +
				" " +
				query,
			async () => {
				await open(query, width);
				const line = await readTable(speech);
				assert.ok(line.text);
				assert.ok(line.count <= 1, JSON.stringify(line));
				assert.ok(
					line.rows.length <= 1 || line.rows.every((count) => count > 1),
					JSON.stringify(line),
				);
				if (line.address !== null)
					assert.match(
						line.address,
						caseInitialCapitalPattern,
						JSON.stringify(line),
					);
			},
		);
};

const registerSaysNextLadderActWithoutCases = ({
	width,
	open,
	gameAddresses,
	readTable,
	speech,
	caseRungPattern,
	createUsesSetupModeQuestionActionCase,
	createKeepsQuestionKindsOffFlashBoardCase,
	createExposesWidestRankSuitCase,
	createShowsSuitHeadingFourKeysFooterCase,
}) => {
	test(`says the next Ladder act without repeating the rung at ${width}`, async () => {
		await open(gameAddresses[2], width);
		assert.doesNotMatch((await readTable(speech)).text, caseRungPattern);
	});
	test(
		`uses the setup mode on the question action at ${width}`,
		createUsesSetupModeQuestionActionCase({ width }),
	);
	test(
		`keeps question kinds off the Flash board at ${width}`,
		createKeepsQuestionKindsOffFlashBoardCase({ width }),
	);
	for (const query of [
		"?screen=table&game=last-card&state=king-debt",
		gameAddresses[1],
		gameAddresses[2],
	])
		test(
			`exposes the widest rank and suit at ${width} ${query}`,
			createExposesWidestRankSuitCase({ query, width }),
		);
	test(`keeps hand and Flash captions on one line with the full name available at ${width}`, async () => {
		for (const query of [
			gameAddresses[0],
			gameAddresses[2],
			gameAddresses[3],
		]) {
			await open(query, width);
			const captions = await readTable(() =>
				[...document.querySelectorAll(".caption-text")]
					.filter((node) => node.checkVisibility())
					.map((node) => {
						const style = getComputedStyle(node);
						return {
							text: node.textContent.trim(),
							lines: Math.round(
								node.offsetHeight / parseFloat(style.lineHeight),
							),
							overflow: style.textOverflow,
							whiteSpace: style.whiteSpace,
						};
					}),
			);
			assert.ok(captions.length, `${query} has visible captions`);
			assert.ok(
				captions.every(
					({ text, lines, overflow, whiteSpace }) =>
						text.length > 0 &&
						lines === 1 &&
						overflow === "ellipsis" &&
						whiteSpace === "nowrap",
				),
				JSON.stringify(captions),
			);
		}
	});

	test(
		`shows the suit heading and its four keys in the footer at ${width}`,
		createShowsSuitHeadingFourKeysFooterCase({ width }),
	);
};

const registerKeepsTableToolsReachableDuringCases = ({
	width,
	open,
	readTable,
	shuffle,
}) => {
	test(
		"keeps the table tools reachable during the question and verdict at " +
			width,
		async () => {
			for (const query of [
				"?screen=table&game=last-card&state=question",
				"?screen=table&game=ladder&state=rung-up",
			]) {
				await open(query, width);
				assert.ok(
					await readTable(() => {
						const window = document
							.querySelector(".question-window")
							.getBoundingClientRect();
						const bar = document.querySelector(".fam").getBoundingClientRect();
						const tools = [
							...document.querySelectorAll(".tools :is(button,a)"),
						].filter((tool) => tool.checkVisibility());
						const portrait = document
							.querySelector(".question-portraits img")
							?.getBoundingClientRect();
						const hit = (tool) => {
							const {
								x,
								y,
								width: measuredWidth,
								height,
							} = tool.getBoundingClientRect();
							return tool.contains(
								document.elementFromPoint(
									x + measuredWidth / 2,
									y + height / 2,
								),
							);
						};
						return (
							window.top >= bar.bottom &&
							tools.length > 0 &&
							tools.every(hit) &&
							(!portrait ||
								tools.every((tool) => {
									const { left, top, right, bottom } =
										tool.getBoundingClientRect();
									return (
										portrait.right <= left ||
										portrait.left >= right ||
										portrait.bottom <= top ||
										portrait.top >= bottom
									);
								}))
						);
					}),
				);
			}
		},
	);
	test(
		"keeps the deck row above the flight and shows the gather in progress at " +
			width,
		async () => {
			const frames = [];
			for (const query of [
				"?screen=table&game=last-card&state=deck-shuffled",
				"?screen=table&game=last-card&state=deck-shuffled&shuffle-time=500",
			]) {
				await open(query, width);
				frames.push(await readTable(shuffle));
			}
			assert.ok(
				frames.every(
					(frame) => frame.row && frame.clear && frame.centres.length,
				),
				JSON.stringify(frames),
			);
			assert.notDeepEqual(frames[0].centres, frames[1].centres);
			const mid = frames[1];
			assert.ok(
				mid.centres.every(
					(x) =>
						x > Math.min(mid.deck, mid.pile) + 1 &&
						x < Math.max(mid.deck, mid.pile) - 1,
				),
				JSON.stringify(mid),
			);
		},
	);
};

const registerCentresSharedWinnersUnderOneCases = ({
	width,
	open,
	readTable,
	caseFirstPlacePattern,
	createGivesSoloPlayerHeadlineSeparateScoreCase,
	createStartsReplacementGotDismissesStorageNoticeCase,
}) => {
	test(
		"centres shared winners under one place and holds column sizes across outcomes at " +
			width,
		async () => {
			const stages = [];
			for (const outcome of [
				"one-winner",
				"two-share-second",
				"two-share-first",
				"all-share-first",
			]) {
				await open(
					`?screen=end&game=ladder&seats=4&finish=early&places=${outcome}`,
					width,
				);
				const stage = await readTable(() => {
					const observedSeats = [...document.querySelectorAll(".end-seat")];
					const bounds = observedSeats.map((s) => s.getBoundingClientRect());
					const labels = [
						...document.querySelectorAll(".end-place-badge"),
					].filter((e) => e.checkVisibility());
					const winners = observedSeats
						.filter((s) => s.dataset.place === "1")
						.map((s) => s.querySelector(".end-figure").getBoundingClientRect());
					return {
						widths: bounds.map((b) => Math.round(b.width)),
						places: labels.map((e) => e.innerText),
						ys: labels.map((e) => Math.round(e.getBoundingClientRect().y)),
						centre:
							(Math.min(...winners.map((b) => b.left)) +
								Math.max(...winners.map((b) => b.right))) /
							2,
					};
				});
				stages.push(stage);
				if (width === 360) {
					assert.match(stage.places.join(" "), caseFirstPlacePattern);
					if (outcome === "two-share-second")
						assert.ok(stage.places.includes("Shared 2nd"));
					assert.ok(
						Math.abs(stage.centre - width / 2) < 2,
						JSON.stringify(stage),
					);
				} else {
					assert.equal(new Set(stage.ys).size, 1);
					if (outcome === "two-share-second")
						assert.ok(stage.places.includes("Shared 2nd"));
					assert.deepEqual(stage.widths, stages[0].widths);
				}
			}
		},
	);
	test(`keeps whole names and balanced lines in the winners’ heading at ${width}`, async () => {
		for (const outcome of ["all-share-first", "two-share-first"]) {
			await open(
				`?screen=end&game=ladder&seats=4&finish=early&places=${outcome}`,
				width,
			);
			const lines = await readTable(() => {
				const title = document.querySelector(".end-winner"),
					walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT),
					textLines = {};
				while (walker.nextNode()) {
					const node = walker.currentNode;
					for (const word of node.data.matchAll(/\S+/g)) {
						const r = document.createRange();
						r.setStart(node, word.index);
						r.setEnd(node, word.index + word[0].length);
						const line = Math.round(r.getBoundingClientRect().top);
						textLines[line] ??= [];
						textLines[line].push(word[0]);
					}
				}
				return Object.values(textLines);
			});
			assert.ok(
				lines.length && lines.every((words) => words.length >= 2),
				JSON.stringify(lines),
			);
			if (outcome === "two-share-first")
				for (const name of ["Bit Flip", "Byte Sized"])
					assert.ok(lines.some((words) => words.join(" ").includes(name)));
		}
	});
	test(
		`gives a solo player a headline and a separate score row at ${width}`,
		createGivesSoloPlayerHeadlineSeparateScoreCase({ width }),
	);
	test(
		"starts the replacement before Got it and dismisses each storage notice at " +
			width,
		createStartsReplacementGotDismissesStorageNoticeCase({ width }),
	);
};

export const registerTableSetupAndResultsCases = ({
	createFitsSinglePlateCase,
	gameAddresses,
	open,
	readTable,
	plateMeasurements,
	speechStates,
	speech,
	initialCapitalPattern: caseInitialCapitalPattern,
	rungPattern: caseRungPattern,
	createUsesSetupModeQuestionActionCase,
	createKeepsQuestionKindsOffFlashBoardCase,
	createExposesWidestRankSuitCase,
	createShowsSuitHeadingFourKeysFooterCase,
	shuffle,
	firstPlacePattern: caseFirstPlacePattern,
	createGivesSoloPlayerHeadlineSeparateScoreCase,
	createStartsReplacementGotDismissesStorageNoticeCase,
	createRetriesFailedTablePartPointerOverCase,
	createShowsDismissesBalloonSStorageNoticeCase,
	createNamesStartActionOnceSetupPromptCase,
}) => {
	for (const width of [360, 1440]) {
		registerFitsSinglePlateCases({
			width,
			createFitsSinglePlateCase,
			gameAddresses,
			open,
			readTable,
			plateMeasurements,
			speechStates,
			speech,
			caseInitialCapitalPattern,
		});
		registerSaysNextLadderActWithoutCases({
			width,
			open,
			gameAddresses,
			readTable,
			speech,
			caseRungPattern,
			createUsesSetupModeQuestionActionCase,
			createKeepsQuestionKindsOffFlashBoardCase,
			createExposesWidestRankSuitCase,
			createShowsSuitHeadingFourKeysFooterCase,
		});
		registerKeepsTableToolsReachableDuringCases({
			width,
			open,
			readTable,
			shuffle,
		});
		registerCentresSharedWinnersUnderOneCases({
			width,
			open,
			readTable,
			caseFirstPlacePattern,
			createGivesSoloPlayerHeadlineSeparateScoreCase,
			createStartsReplacementGotDismissesStorageNoticeCase,
		});
		test(
			`retries the failed table part with a pointer over Setup at ${width}`,
			createRetriesFailedTablePartPointerOverCase({ width }),
		);
		test(
			`shows and dismisses Balloon’s storage notice at ${width}`,
			createShowsDismissesBalloonSStorageNoticeCase({ width }),
		);
		test(
			`names the start action once in the setup prompt at ${width}`,
			createNamesStartActionOnceSetupPromptCase({ width }),
		);
	}
};
