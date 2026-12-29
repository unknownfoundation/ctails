import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { it } from "node:test";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
	lastCardGame,
} from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { resolveSelectedOffer } from "../../../src/cloudforest/engine/offer.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { storeFixture } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { dist, part, views } from "../../support/cloudforest/built-board.mjs";

const checkPrepareStore = async ({
	session,
	game,
	seatCount,
	collectMove,
	engine,
	lastCardMove,
	suitButtons,
}) => {
	const before = session.table;
	const buttons = [...listMarkupNodes(parseHtml(session.html))].filter(
		(node) => node.name === "button" && node.attributes["data-move"],
	);
	const rightAnswer =
		game === lastCardGame
			? seatCount === 2 || before.completedTurns === 0
			: game === collect || before.results.length % 3 !== 0;
	const mark = rightAnswer ? "right" : "wrong";
	const button = buttons.find((node) => {
		const move = JSON.parse(node.attributes["data-move"]);
		return (
			["choose", "show", "next"].includes(move.type) ||
			(move.type === "mark" && move.outcome === mark)
		);
	});
	if (button) await session.clickControl(button.attributes);
	else if (game === collect) {
		await session.applyPlayAction(
			collectMove(engine.listLegalActions(before), before),
		);
	} else {
		const legal = engine.listLegalActions(before);
		const drawMove = legal.find((move) => move.type === "draw");
		const action =
			drawMove ??
			(game === lastCardGame
				? lastCardMove(legal, before)
				: legal.find((move) =>
						["play", "choose", "remove"].includes(move.type),
					));
		assert.ok(action, before.phase);
		// The same deck button handles Last card and Ladder.
		if (drawMove) await session.clickControl({ id: "draw-card" });
		else if (action.type === "nameSuit")
			await session.clickControl(
				suitButtons.find((node) => node.attributes["data-suit"] === action.suit)
					.attributes,
			);
		else await session.clickHand(action.id);
	}
	assert.notEqual(session.table, before, before.phase);
};

const prepareStore = async ({
	buildFullAnswerHistory,
	mountBoard,
	game,
	seatCount,
	tableFor,
	cards,
	collectMove,
	lastCardMove,
}) => {
	const store = storeFixture();
	const history = buildFullAnswerHistory(store);
	let now = 0;
	const session = mountBoard({
		game,
		way: "aloud",
		store,
		history,
		now: () => now,
		loadHistory: async () => history,
		seatCount,
	});
	const suitButtons = [
		...listMarkupNodes(parseHtml(part("table").board)),
	].filter((node) => node.name === "button" && node.attributes["data-suit"]);
	await session.start();
	assert.equal(session.table.seats.length, seatCount);
	const engine = tableFor(game, cards);
	const names = Object.fromEntries(
		session.table.seats.map(({ id, slots }) => [
			id,
			["<Fox>", "Hare", "Owl", "Bear"][slots[0]],
		]),
	);
	for (; !session.table.report && now < 1000; now++) {
		await checkPrepareStore({
			session,
			game,
			seatCount,
			collectMove,
			engine,
			lastCardMove,
			suitButtons,
		});
	}
	const table = session.table;
	assert.ok(table.report);
	if (game === lastCardGame)
		assert.equal(
			table.report.reason,
			seatCount === 2 ? "empty-hand" : "decks-spent",
		);
	const { nodes, end, main } = session.ending;
	assert.equal(end.hidden, false);
	assert.equal(main.dataset.screen, "end");
	const groups = nodes.get(".end-places").children;
	const items = groups.flatMap((group) => group.children[0].children);
	assert.deepEqual(
		items.map(({ dataset }) => ({
			seat: dataset.seat,
			place: Number(dataset.place),
			score: Number(dataset.score),
			animal: dataset.animal,
			right: Number(dataset.right),
		})),
		Array.from(table.report.places, ({ seat, place, keys }) => ({
			seat,
			place,
			score: keys[0],
			animal: table.seats.find((row) => row.id === seat).animals[0],
			right: table.results.filter(
				(result) => result.seat === seat && result.outcome === "right",
			).length,
		})),
	);
	return { names, table, nodes, groups, items };
};

const checkItemItemsSeatAnimalPlace = ({
	items,
	animalParts,
	names,
	game,
	groups,
	table,
	nodes,
	caseClassSourceLinksPattern,
}) => {
	for (const item of items) {
		const { seat, animal } = item.dataset;
		const [place, score, right] = [
			item.dataset.place,
			item.dataset.score,
			item.dataset.right,
		].map(Number);
		assert.match(item.innerHTML, new RegExp(`href="#podium-${animal}-head"`));
		for (const [, id] of item.innerHTML.matchAll(/href="#(w-[^"]+)"/g))
			assert.ok(animalParts.has(id), id);
		assert.equal(item.innerHTML.includes("podium-star"), place === 1);
		const values = item.children.at(-1).children;
		assert.equal(
			values.find((node) => node.className === "end-seat-name").textContent,
			names[seat],
		);
		const scoreText = values.find(
			(node) => node.className === "end-seat-score",
		).textContent;
		if (game === lastCardGame)
			assert.equal(
				scoreText,
				right + (right === 1 ? " right answer" : " right answers"),
			);
		else assert.match(scoreText, new RegExp(`(?:^| )${score}(?: |$)`));
		// where the score is the right answers (Last card), the totals do not count them again
		const rightTotal = values
			.find((node) => node.className === "end-seat-totals")
			.children.find((node) => node.className === "end-seat-right");
		if (game === lastCardGame) assert.equal(rightTotal, undefined);
		else assert.equal(rightTotal.textContent, `${right} right`);
	}
	assert.equal(
		groups.length,
		new Set(table.report.places.map((row) => row.place)).size,
	);
	assert.deepEqual(
		nodes
			.get(".missed")
			.children.map(({ dataset }) => [dataset.card, dataset.seat]),
		table.report.misses.map(({ id, seat }) => [id, seat]),
	);
	for (const miss of nodes.get(".missed").children) {
		assert.ok(
			miss.children.some((node) => node.className === "end-miss-answer"),
		);
		assert.match(miss.children.at(-1).outerHTML, caseClassSourceLinksPattern);
	}
};

const registerKeepsQuestionAnswerOnwardActionsCases = ({
	cards,
	tableFor,
	draw,
	caseH2IdQuestionHeadingPattern,
	caseButtonPattern,
	caseChangeUntilYouConfirmPattern,
	caseCorrectAnswerPattern,
	caseClassSourceLinksLargePattern,
	caseClassVerdictPattern,
	caseHrefOkNoPattern,
}) => {
	for (const [game, states] of [
		[lastCardGame, ["question", "right", "wrong", "time-up", "answer-shown"]],
		[collect, ["question", "right", "wrong", "time-up", "answer-shown"]],
		[
			ladder,
			[
				"question",
				"rung-up",
				"rung-down",
				"rung-same",
				"time-up",
				"answer-shown",
			],
		],
		[flash, ["question", "answer-shown", "right", "time-up"]],
	]) {
		it(
			game.id +
				" keeps the question, answer and onward actions in the same sheet",
			() => {
				const gallery = part(`review-${game.id}`),
					deck = cards.concat(gallery.cards ?? []);
				const engine = tableFor(game, deck);
				for (const state of states) {
					const entry = Object.entries(gallery.positions).find(
						([query]) => new URLSearchParams(query).get("state") === state,
					);
					assert.ok(entry, state);
					const table = Object.fromEntries(
						Object.entries(entry[1]).map(([key, index]) => [
							key,
							gallery.fields[key][index],
						]),
					);
					const view = draw({
						table,
						engine,
						deck,
						detail: {
							state,
							drawing: gallery.drawing,
						},
					});
					const { page } = deck.find((card) => card.id === table.question.id);
					assert.ok(view.question, `${state} has a question sheet`);
					assert.ok(
						view.question.body.includes(views.escape(page.prompt.ask)),
						`${state} retains the question`,
					);
					assert.match(view.question.body, caseH2IdQuestionHeadingPattern);
					assert.match(view.question.actions, caseButtonPattern);
					assert.doesNotMatch(
						view.question.body,
						caseChangeUntilYouConfirmPattern,
					);
					if (table.question.revealed) {
						assert.match(view.question.body, caseCorrectAnswerPattern);
						if (page.explanation)
							assert.ok(
								view.question.body.includes(views.escape(page.explanation)),
								`${state} includes the explanation`,
							);
						assert.match(view.question.body, caseClassSourceLinksLargePattern);
						if (table.question.judged) {
							assert.match(view.question.body, caseClassVerdictPattern);
							assert.doesNotMatch(view.question.body, caseHrefOkNoPattern);
						}
					}
				}
			},
		);
	}
	it("admits the shipped Storage Last card questions without a length menu", () => {
		const offer = resolveSelectedOffer({
			rule: ruleBook.games["last-card"],
			cards: part("deck-storage"),
			areas: ["storage"],
			seats: 2,
		});
		assert.deepEqual(offer.reasons, []);
		assert.deepEqual(offer.counts, []);
		assert.equal(offer.menu, undefined);
	});
};

const registerRecordsConfirmedAnswerAnotherTabCases = ({
	buildFullAnswerHistory,
	mountBoard,
	tableFor,
	cards,
}) => {
	it("records a confirmed answer when another tab saves after the opening storage probe", async () => {
		const store = storeFixture();
		const history = buildFullAnswerHistory(store);
		const now = () => 0;
		let supplyHistory;
		const ready = new Promise((resolve) => {
			supplyHistory = resolve;
		});
		const restored = mountBoard({
			game: ladder,
			way: "aloud",
			store,
			history: undefined,
			now,
			loadHistory: () => ready,
		});
		assert.equal(store.getItem("cloudforest.current-table-key"), null);

		const other = mountBoard({
			game: ladder,
			way: "aloud",
			store,
			history,
			now,
		});
		await other.start();
		const engine = tableFor(ladder, cards);
		await other.applyPlayAction(
			engine
				.listLegalActions(other.table)
				.find((action) => action.type === "play"),
		);
		const id = other.table.question.id;
		const area = cards.find((card) => card.id === id).area;

		const opening = restored.applyPlayingCheckpointRecovery();
		supplyHistory(history);
		assert.equal(await opening, true);
		await restored.applyPlayAction({ type: "resume" });
		await restored.applyPlayAction({ type: "show" });
		await restored.applyPlayAction({ type: "mark", outcome: "right" });
		assert.deepEqual(history.buildAnsweredIds(area), [id]);
	});
	it("ships each icon a dealt card or service control can show", () => {
		const sources = new Set(
			cards.flatMap((c) =>
				[...listMarkupNodes(parseHtml(c.face + c.page.tile))]
					.filter((n) => n.name === "img")
					.map((n) => n.attributes.src),
			),
		);
		assert.ok(sources.size);
		for (const src of sources) assert.ok(existsSync(new URL(src, dist)), src);
	});
	it("keeps artwork on the small card and drops the former window artwork field", () => {
		assert.ok(cards.some((card) => card.face.includes('class="field"')));
		assert.ok(cards.every((card) => !Object.hasOwn(card, "art")));
	});
};

export const registerBoardResumeAndContentCases = ({
	buildFullAnswerHistory,
	mountBoard,
	tableFor,
	cards,
	collectMove,
	lastCardMove,
	animalParts,
	classSourceLinksPattern: caseClassSourceLinksPattern,
	draw,
	h2IdQuestionHeadingPattern: caseH2IdQuestionHeadingPattern,
	buttonPattern: caseButtonPattern,
	changeUntilYouConfirmPattern: caseChangeUntilYouConfirmPattern,
	correctAnswerPattern: caseCorrectAnswerPattern,
	classSourceLinksLargePattern: caseClassSourceLinksLargePattern,
	classVerdictPattern: caseClassVerdictPattern,
	hrefOkNoPattern: caseHrefOkNoPattern,
}) => {
	for (const game of [lastCardGame, collect, ladder, flash])
		for (const seatCount of [2, 4]) {
			it(
				game.id +
					" renders the engine’s actual ending after a whole game for " +
					seatCount +
					" seats",
				async () => {
					const { names, table, nodes, groups, items } = await prepareStore({
						buildFullAnswerHistory,
						mountBoard,
						game,
						seatCount,
						tableFor,
						cards,
						collectMove,
						lastCardMove,
					});
					checkItemItemsSeatAnimalPlace({
						items,
						animalParts,
						names,
						game,
						groups,
						table,
						nodes,
						caseClassSourceLinksPattern,
					});
				},
			);
		}

	registerKeepsQuestionAnswerOnwardActionsCases({
		cards,
		tableFor,
		draw,
		caseH2IdQuestionHeadingPattern,
		caseButtonPattern,
		caseChangeUntilYouConfirmPattern,
		caseCorrectAnswerPattern,
		caseClassSourceLinksLargePattern,
		caseClassVerdictPattern,
		caseHrefOkNoPattern,
	});

	registerRecordsConfirmedAnswerAnotherTabCases({
		buildFullAnswerHistory,
		mountBoard,
		tableFor,
		cards,
	});
};
