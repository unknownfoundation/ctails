import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import {
	forestIndex,
	openTable,
	pressRulesLink,
} from "../support/table-page.mjs";

const registerRulesReadGameTurnEndCases = ({
	caseGames,
	readings,
	caseSectionHeadings,
	caseTypeSize,
	width,
}) => {
	for (const { game, title } of caseGames) {
		test(
			String(game) +
				" rules read as The game, A turn and The end in one column of lists, with pictures beside the text",
			() => {
				const reading = readings.get(game);
				assert.deepEqual(reading.headings, caseSectionHeadings);
				assert.equal(reading.columns, 1);
				assert.equal(reading.lists, true);
				assert.ok(
					reading.rows >= caseSectionHeadings.length,
					`${game} has rows to read`,
				);
				assert.equal(reading.picturesFirst, true);
				assert.ok(
					reading.words.includes(
						"Opening Rules holds both clocks. Back returns straight to play.",
					),
				);
				assert.ok(
					reading.words.includes(
						"End game on the table asks whether to keep playing, restart or leave. In Pause, End game returns straight to game choice.",
					),
				);
			},
		);

		test(
			String(game) +
				" rules draw their cards and decks with no plate behind them",
			() => {
				assert.equal(readings.get(game).picturesBare, true);
			},
		);

		test(
			String(game) +
				" rules read in the requested type size and open with the goal",
			() => {
				const reading = readings.get(game);
				assert.deepEqual(reading.type, [caseTypeSize[width]]);
				assert.equal(
					reading.lead,
					caseGames.find((row) => row.game === game).goal,
				);
			},
		);

		test(
			String(game) +
				" rules head shows the game's name on one line beside one green Back link",
			() => {
				const reading = readings.get(game);
				assert.equal(reading.title, title);
				assert.equal(reading.titleLines, 1);
				assert.equal(reading.mastheads, 0);
				assert.deepEqual(reading.links, [
					{ text: "Back", href: "index.html", beside: true, green: true },
				]);
				assert.equal(reading.windows, 0);
			},
		);

		test(`${game} rules end with its cards, row by row`, () => {
			const reading = readings.get(game);
			assert.equal(reading.cardsHeading, "The cards");
			assert.deepEqual(
				reading.cardRows,
				caseGames.find((row) => row.game === game).cardRows,
			);
			assert.ok(
				reading.cardFaces.every((count) => count > 0),
				`every row shows its faces ${reading.cardFaces}`,
			);
			assert.ok(
				reading.cardRowTops.every(
					(top, index) => !index || top > reading.cardRowTops[index - 1],
				),
				"rows stand one under the other",
			);
		});

		test(`${game} rules draw only from drawings the page holds`, () => {
			const reading = readings.get(game);
			assert.ok(reading.drawings.length > 0, `${game} draws something`);
			assert.deepEqual(
				reading.drawings.filter(([, held]) => !held),
				[],
			);
		});

		test(`${game} rules paint the bullets Forest leaf green`, () => {
			const reading = readings.get(game);
			assert.deepEqual(
				reading.markers.filter((colour) => colour !== reading.leafGreen),
				[],
			);
		});
	}
};

const registerGameDealsHandDealsSixCases = ({
	caseGames,
	readings,
	caseSixCards,
	caseCollectRight,
	caseCollectMiss,
	caseRemovedCollectWords,
	caseLadderFallback,
	liveBindings,
	width,
	height,
}) => {
	test("every game that deals a hand deals six cards", () => {
		for (const { game, dealsSix: _dealsSix } of caseGames.filter(
			(row) => row.dealsSix,
		)) {
			assert.match(readings.get(game).words.join(" "), caseSixCards, game);
		}
		assert.doesNotMatch(readings.get("flash").words.join(" "), caseSixCards);
	});

	test("Collect answers a card from its own hand: right swaps it for the deck's top card, wrong or late keeps it", () => {
		const words = readings.get("collect").words.join(" ");
		assert.ok(
			words.includes(caseCollectRight) && words.includes(caseCollectMiss),
			words,
		);
		assert.doesNotMatch(words, caseRemovedCollectWords);
	});

	test("Ladder explains the harder fallback and the number card’s unchanged worth", () => {
		const [numbers] = readings.get("ladder").cardLines;
		assert.ok(numbers.includes(caseLadderFallback), numbers);
	});

	test("each game of the catalogue offers its own Rules link and opens its rules page, with no rules window left", async () => {
		await openTable({
			page: liveBindings.page,
			query: "",
			width,
			height: height(width),
		});
		const links =
			await liveBindings.page.js(`[...document.querySelectorAll('.game')].map(game => {
          const rules = game.querySelector('.game-rules');
          return [game.dataset.game, rules?.textContent.trim(), rules?.getAttribute('href')];
        })`);
		assert.deepEqual(
			links,
			caseGames.map(({ game }) => [game, "Rules", `rules-${game}.html`]),
		);
		assert.equal(
			await liveBindings.page.js(
				"document.querySelectorAll('#rules, [data-rules], dialog[id=rules]').length",
			),
			0,
		);
		for (const { game, title } of caseGames) {
			await openTable({
				page: liveBindings.page,
				query: "",
				width,
				height: height(width),
			});
			await pressRulesLink(
				liveBindings.page,
				`.game[data-game="${game}"] .game-rules`,
				game,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.sheet-head h1').textContent.trim()",
				),
				title,
			);
		}
	});

	test("opening a game from the catalogue opens its setup, not its rules", async () => {
		for (const { game } of caseGames) {
			await openTable({
				page: liveBindings.page,
				query: "?screen=setup&step=players&game=last-card",
				width,
				height: height(width),
			});
			assert.ok(
				await liveBindings.page.press(
					`document.querySelector('.game-open[data-game="${game}"]')`,
				),
			);
			const ready =
				"document.querySelector('#set:modal')?.dataset.page === '1'";
			for (
				let attempt = 0;
				attempt < 80 && !(await liveBindings.page.js(ready));
				attempt++
			)
				await new Promise((done) => setTimeout(done, 30));
			assert.equal(await liveBindings.page.js(ready), true, game);
			assert.ok(
				await liveBindings.page.js("location.pathname.endsWith('index.html')"),
			);
		}
	});
};

const registerTableSToolsOfferRulesCases = ({
	caseGames,
	liveBindings,
	width,
	height,
}) => {
	test("the table's tools offer Rules as a link to the game's rules page", async () => {
		for (const { game, title, table } of caseGames) {
			await openTable({
				page: liveBindings.page,
				query: table,
				width,
				height: height(width),
			});
			const expected = new URL(`rules-${game}.html`, forestIndex);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#rules-open').href",
				),
				expected.href,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelectorAll('#rules').length",
				),
				0,
			);
			await pressRulesLink(liveBindings.page, "#rules-open", game);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.sheet-head h1').textContent.trim()",
				),
				title,
			);
		}
	});

	test("the pause offers End game, Rules and Play on, and its Rules leads to the game's rules page", async () => {
		for (const { game, title, paused } of caseGames) {
			await openTable({
				page: liveBindings.page,
				query: paused,
				width,
				height: height(width),
			});
			assert.deepEqual(
				await liveBindings.page.js(
					"[...document.querySelectorAll('#cover .pause-actions > .action-button')].map(control => control.textContent.trim())",
				),
				["End game", "Rules", "Play on"],
			);
			await pressRulesLink(
				liveBindings.page,
				'#cover [data-paused-tool="rules"]',
				game,
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('.sheet-head h1').textContent.trim()",
				),
				title,
			);
		}
	});
};

export const registerRulesContentAndLinksCases = ({
	games: caseGames,
	readings,
	sectionHeadings: caseSectionHeadings,
	typeSize: caseTypeSize,
	width,
	sixCards: caseSixCards,
	collectRight: caseCollectRight,
	collectMiss: caseCollectMiss,
	removedCollectWords: caseRemovedCollectWords,
	ladderFallback: caseLadderFallback,
	height,
	liveBindings,
}) => {
	registerRulesReadGameTurnEndCases({
		caseGames,
		readings,
		caseSectionHeadings,
		caseTypeSize,
		width,
	});

	registerGameDealsHandDealsSixCases({
		caseGames,
		readings,
		caseSixCards,
		caseCollectRight,
		caseCollectMiss,
		caseRemovedCollectWords,
		caseLadderFallback,
		liveBindings,
		width,
		height,
	});

	registerTableSToolsOfferRulesCases({
		caseGames,
		liveBindings,
		width,
		height,
	});
};
