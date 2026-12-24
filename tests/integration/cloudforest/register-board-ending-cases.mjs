import { registry as readSiteRegistry } from "../../../scripts/shared/testing/roots.mjs";
import { part } from "../../support/cloudforest/built-board.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../fixtures/cloudforest/board-game-position.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { storeFixture } from "../../fixtures/cloudforest/table-fixtures.mjs";

const registerFlashEndsFirstPlaceSeatsCases = ({
	renderEnding,
	tableFor,
	cards,
}) => {
	for (const winners of [1, 2, 4]) {
		it(
			"Flash ends with " +
				winners +
				" first-place seats under a line that names only the empty board",
			async () => {
				const dealtCards = makeDeck(23).map((card) => ({
					...card,
					band: "low",
				}));
				const position = startBoardGame(flash, { seats: 4, cards: dealtCards });
				const leaders = position.table.seats
					.slice(0, winners)
					.map(({ id }) => id);
				const names = Object.fromEntries(
					position.table.seats.map(({ id }, index) => [
						id,
						["Fox", "Hare", "Owl", "Bear"][index],
					]),
				);
				for (let turn = 0; turn < 40; turn++) {
					const wins =
						turn >= 36 &&
						winners < 4 &&
						leaders.includes(position.table.turnSeat);
					position.answer(wins ? "right" : "wrong");
					position.act("next");
				}
				assert.equal(
					position.table.report.places.filter(({ place }) => place === 1)
						.length,
					winners,
				);
				const { nodes } = await renderEnding({
					table: {
						...position.table,
						report: { ...position.table.report, misses: [] },
					},
					names,
					variant: 0,
				});
				// the heading names the winners; the line under it says only how the game ended, whoever shares first place
				const parts = nodes.get(".end-owl").children;
				const owl = parts
					.map((recordPart) => recordPart.alt ?? recordPart.textContent)
					.join("");
				assert.equal(
					parts.filter((recordPart) => recordPart.tag === "img").length,
					0,
				);
				assert.equal(owl, ruleBook.shared.owlVariants["ended.board-empty"][0]);
			},
		);
	}

	for (const game of [lastCardGame, collect, ladder, flash]) {
		it(`${game.id} ships a paused question in place of its old abandon review`, () => {
			const registry = readSiteRegistry("cloudforest");
			const gallery = part(`review-${game.id}`);
			assert.ok(Object.keys(gallery.positions).length);
			assert.ok(
				!Object.keys(gallery.positions).some(
					(query) => new URLSearchParams(query).get("state") === "abandon",
				),
			);
			assert.ok(
				!registry.states.some(
					(row) => new URLSearchParams(row.state).get("state") === "abandon",
				),
			);
			const paused = Object.entries(gallery.positions).find(
				([query]) => new URLSearchParams(query).get("state") === "paused",
			);
			assert.ok(paused, game.id);
			const table = Object.fromEntries(
				Object.entries(paused[1]).map(([field, index]) => [
					field,
					gallery.fields[field][index],
				]),
			);
			assert.deepEqual(table.covers, ["pause"]);
			assert.ok(table.question?.id);
			assert.ok(tableFor(game, cards).isCheckpointValid(table));
		});
	}

	function threeSeatEnding() {
		const review = part("review-last-card");
		const stored = review.positions["?screen=end&seats=3"];
		const table = Object.fromEntries(
			Object.entries(stored).map(([field, index]) => [
				field,
				review.fields[field][index],
			]),
		);
		const names = Object.fromEntries(table.seats.map(({ id }) => [id, id]));
		return { table, names };
	}
	return { threeSeatEnding };
};

const registerThreeSeatReviewEndingShowsCases = ({
	threeSeatEnding,
	renderEnding,
	cards,
	caseInvalidSourceAddressFilePattern,
	buildFullAnswerHistory,
	mountBoard,
}) => {
	it("the three-seat review ending shows missed answers with their source links", async () => {
		const { table, names } = threeSeatEnding();
		const { nodes } = await renderEnding({ table, names, variant: 0 });
		assert.equal(nodes.get(".end-misses").hidden, false);
		const rows = nodes.get(".missed").children;
		assert.ok(rows.length > 0);
		for (const row of rows) {
			const card = cards.find(
				(targetCard) => targetCard.id === row.dataset.card,
			);
			assert.ok(table.ledger.questions[card.id]);
			const miss = table.report.misses.find(
				(missedAnswer) =>
					missedAnswer.id === card.id && missedAnswer.seat === row.dataset.seat,
			);
			assert.deepEqual(miss.reference, {
				area: card.area,
				service: card.service,
				pointers: card.rests_on,
			});
			assert.ok(table.answerCounts[row.dataset.seat].missedAnswers > 0);
			const links = [...listMarkupNodes(parseHtml(row.children.at(-1)))].filter(
				(node) => node.name === "a",
			);
			assert.ok(links.length > 1);
			assert.ok(
				links.every(
					(link) => link.attributes.href && link.attributes.target === "_blank",
				),
			);
		}
	});

	it("the ending refuses an invalid AWS source from a missed card", async () => {
		const { table, names } = threeSeatEnding();
		const [miss] = table.report.misses;
		const playingCards = new Map(
			cards.map((targetCard) => [targetCard.id, targetCard]),
		);
		const card = playingCards.get(miss.id);
		playingCards.set(miss.id, {
			...card,
			page: { ...card.page, sources: ["file:///not-an-aws-page"] },
		});

		await assert.rejects(
			renderEnding({ table, names, variant: 0, playingCards }),
			new RegExp(caseInvalidSourceAddressFilePattern),
		);
	});

	it("the Last card motion review starts the table with the addressed seed", async () => {
		const [scene] = JSON.parse(
			readFileSync(
				new URL(
					"../../browser/cloudforest/motion/scenes.json",
					import.meta.url,
				),
				"utf8",
			),
		);
		assert.equal(scene.name, "Last card deals one card per seat in order");
		const address = new URLSearchParams(scene.state);
		const store = storeFixture();
		const history = buildFullAnswerHistory(store);
		const session = mountBoard({
			game: lastCardGame,
			way: "pick",
			store,
			history,
			now: () => 0,
			loadHistory: async () => history,
			seatCount: 2,
			address,
		});
		await session.start();
		assert.equal(session.table.seed, 42);
	});
};

export const registerBoardEndingCases = ({
	renderEnding,
	tableFor,
	cards,
	invalidSourceAddressFilePattern: caseInvalidSourceAddressFilePattern,
	buildFullAnswerHistory,
	mountBoard,
}) => {
	const { threeSeatEnding } = registerFlashEndsFirstPlaceSeatsCases({
		renderEnding,
		tableFor,
		cards,
	});

	registerThreeSeatReviewEndingShowsCases({
		threeSeatEnding,
		renderEnding,
		cards,
		caseInvalidSourceAddressFilePattern,
		buildFullAnswerHistory,
		mountBoard,
	});
};
