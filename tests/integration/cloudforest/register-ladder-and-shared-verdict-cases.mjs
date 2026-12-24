import { part } from "../../support/cloudforest/built-board.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	storeFixture,
	storedSnapshot,
} from "../../fixtures/cloudforest/table-fixtures.mjs";

const checkSessionApplyPlayActionTypeHide = async ({
	store,
	t,
	initial,
	open,
	stepState,
}) => {
	await stepState.session.applyPlayAction({ type: "hide" });
	stepState.clock += 90000;
	await stepState.session.applyPlayAction({ type: "visible" });
	const checkpoint = storedSnapshot(store);
	assert.equal(checkpoint.tableId, t.tableId);
	assert.equal(checkpoint.question.id, t.question.id);
	assert.ok(checkpoint.revision > initial.revision);
	stepState.session = open();
	await stepState.session.loadPlayCheckpoint();
	assert.deepEqual(stepState.session.table.covers, ["pause"]);
	assert.deepEqual(stepState.session.table.question, t.question);
	assert.deepEqual(stepState.session.table.zones, t.zones);
	assert.equal(stepState.session.table.answerLeftMs, t.answerLeftMs);
	await stepState.session.applyPlayAction({ type: "resume" });
	stepState.clock += t.answerLeftMs;
	await stepState.session.applyPlayAction({ type: "clock" });
	assert.equal(stepState.session.table.results.at(-1).outcome, "late");
	stepState.restored = true;
};

const prepareLegal = async ({
	tableFor,
	game,
	cards,
	t,
	collectMove,
	press,
	controls,
	stepState,
}) => {
	const legal = tableFor(game, cards).listLegalActions(t);
	const gameAction = (() => {
		if (game === collect && ["ready", "owing"].includes(t.phase)) {
			return collectMove(legal, t);
		}
		if (game === ladder && t.phase === "choose") {
			return legal.find((move) => move.type === "play");
		}
		return null;
	})();
	const answer =
		t.question && cards.find((card) => card.id === t.question.id)?.right;
	const action =
		gameAction ??
		legal.find(
			(move) =>
				move.type === "pick" &&
				answer?.includes(move.choice) &&
				!t.question.picks.includes(move.choice),
		) ??
		press(controls(stepState.session.html), t);
	if (action.type === "draw")
		await stepState.session.clickControl({ id: "draw-card" });
	else await stepState.session.applyPlayAction(action);
	return { action };
};

const checkPartialGameFlashPickShow = async ({
	game,
	action,
	open,
	stepState,
}) => {
	if (
		!stepState.partial &&
		((game === flash && ["pick", "show"].includes(action.type)) ||
			(game === collect && action.type === "play") ||
			(game === ladder && ["pick", "show"].includes(action.type)))
	) {
		const before = stepState.session.table;
		stepState.session = open();
		await stepState.session.loadPlayCheckpoint();
		for (const key of ["question", "flash", "collect", "ladder", "turnSeat"])
			assert.deepEqual(stepState.session.table[key], before[key]);
		await stepState.session.applyPlayAction({ type: "resume" });
		stepState.partial = true;
	}
};

const checkPoints = ({ caseFlashWorth, t, cards, actual }) => {
	const points = caseFlashWorth;
	const scores = Object.fromEntries(t.seats.map(({ id }) => [id, 0]));
	for (const row of t.results.slice(1))
		scores[row.seat] += points[cards.find((card) => card.id === row.id).band];
	assert.deepEqual(
		actual.map(([seat, , score]) => [seat, score]),
		Object.entries(scores).sort((a, b) => b[1] - a[1]),
	);
	assert.deepEqual(
		actual.map(([, place, _score]) => place),
		actual.map(
			([, , score]) =>
				Object.values(scores).filter((other) => other > score).length + 1,
		),
	);
};

const registerSpokenLadderPutsCollectiveRightCases = ({
	draw,
	tableFor,
	cards,
	caseFirstCorrectChoicePattern,
	caseSecondCorrectChoicePattern,
	caseClassAnswerLineFirstPattern,
}) => {
	registerKeepsLadderVerdictQuestionWindowCases({
		draw,
		tableFor,
		cards,
		caseFirstCorrectChoicePattern,
		caseSecondCorrectChoicePattern,
		caseClassAnswerLineFirstPattern,
	});

	it("Spoken Ladder puts the collective Right and Missed verdicts in the footer.", () => {
		const { fields, positions } = part("review-ladder");
		const ref = Object.entries(positions).find(([key]) => {
			const params = new URLSearchParams(key);
			return (
				params.get("state") === "shown" && params.get("answers") === "aloud"
			);
		})[1];
		const table = Object.fromEntries(
			Object.entries(ref).map(([key, index]) => [key, fields[key][index]]),
		);
		const view = draw({ table, engine: tableFor(ladder, cards), deck: cards });
		assert.deepEqual(
			[...listMarkupNodes(parseHtml(view.question.actions))]
				.filter((node) => node.name === "button")
				.map(readTextContent),
			["Missed", "Right"],
		);
	});
};

const registerKeepsLadderVerdictQuestionWindowCases = ({
	draw,
	tableFor,
	cards,
	caseFirstCorrectChoicePattern,
	caseSecondCorrectChoicePattern,
	caseClassAnswerLineFirstPattern,
}) => {
	it("keeps the Ladder verdict in its question window while the plate carries the rung", () => {
		const { fields, positions } = part("review-ladder");
		const table = Object.fromEntries(
			Object.entries(positions["game=ladder&state=up"]).map(([key, index]) => [
				key,
				fields[key][index],
			]),
		);
		const view = draw({ table, engine: tableFor(ladder, cards), deck: cards });
		assert.equal(view.html, "");
		assert.equal(view.state, "up");
		assert.ok(view.question);
	});

	it("Ladder can answer two choices in the shared window without a rank strip", () => {
		const original = cards.find(
			(card) => card.id === "amazon-api-gateway/limit-1#component-to-job",
		);
		const record = {
			...original,
			choiceVersion: 2,
			right: ["answer", "second-answer"],
			choiceLabels: {
				...original.choiceLabels,
				answer: "First correct choice",
				"second-answer": "Second correct choice",
			},
		};
		const deck = cards.filter(
			(card) =>
				card.area === record.area &&
				card.id !== record.id &&
				!card.rests_on.some(
					(pointer) =>
						record.rests_on.includes(pointer) || card.band === record.band,
				),
		);
		const engine = tableFor(ladder, [record, ...deck]);
		const seats = [{ id: "1", slots: [0], animals: ["fox"] }];
		let table;
		let choose;
		const createLadderCanAnswerTwoChoicesSharedCase = () => (action) =>
			action.type === "play" &&
			table.rules.game.answerBandsByType[
				table.cardPlaces[action.id].type
			].includes(record.band);
		for (let seed = 0; seed < 32 && !choose; seed++) {
			({ table } = engine.start(
				{
					game: "ladder",
					seats,
					areas: [record.area],
					way: "pick",
					answerSeconds: 120,
					height: 5,
				},
				{ tableId: "mixed", seed, now: 0 },
			));
			choose = engine
				.listLegalActions(table)
				.find(createLadderCanAnswerTwoChoicesSharedCase());
		}
		assert.ok(choose);
		const advance = (action) => {
			table = engine.applyTableAction(table, {
				...action,
				tableId: table.tableId,
				revision: table.revision,
				now: 0,
			}).table;
		};
		advance(choose);
		assert.equal(table.question.id, record.id);
		const selected = table.cardPlaces[choose.id];
		const { question } = draw({ table, engine, deck: [record, ...deck] });
		assert.equal(question.suit, selected.suit);
		assert.equal(question.header, "");
		assert.match(question.body, caseFirstCorrectChoicePattern);
		assert.match(question.body, caseSecondCorrectChoicePattern);
		for (const choice of record.right)
			advance(
				engine
					.listLegalActions(table)
					.find((action) => action.type === "pick" && action.choice === choice),
			);
		advance(
			engine
				.listLegalActions(table)
				.find((action) => action.type === "confirm"),
		);
		assert.equal(table.results.at(-1).outcome, "right");
		assert.equal(table.results.at(-1).kind, selected.kind);
		const shown = draw({ table, engine, deck: [record, ...deck] }).question
			.body;
		assert.match(shown, caseClassAnswerLineFirstPattern);
	});
};

export const registerLadderAndSharedVerdictCases = ({
	draw,
	tableFor,
	cards,
	firstCorrectChoicePattern: caseFirstCorrectChoicePattern,
	secondCorrectChoicePattern: caseSecondCorrectChoicePattern,
	classAnswerLineFirstPattern: caseClassAnswerLineFirstPattern,
	buildFullAnswerHistory,
	mountBoard,
	collectMove,
	press,
	controls,
	flashWorth: caseFlashWorth,
	areas,
}) => {
	registerSpokenLadderPutsCollectiveRightCases({
		draw,
		tableFor,
		cards,
		caseFirstCorrectChoicePattern,
		caseSecondCorrectChoicePattern,
		caseClassAnswerLineFirstPattern,
	});
	for (const game of [collect, ladder, flash])
		for (const way of ruleBook.games[game.id].ways) {
			it(
				game.id +
					" plays " +
					way +
					" through a covered question, reload and the last score",
				async () => {
					const store = storeFixture();
					const history = buildFullAnswerHistory(store);
					let clock = 0,
						restored = false,
						partial = false;
					const open = () =>
						mountBoard({ game, way, store, history, now: () => clock });
					let session = open();
					await session.start();
					const started = session.table;
					const initial = storedSnapshot(store);
					assert.equal(initial.tableId, started.tableId);
					for (let i = 0; !session.table.endReason && i < 1000; i++) {
						const t = session.table;
						if (!restored && t.question && !t.question.revealed) {
							await checkSessionApplyPlayActionTypeHide({
								store,
								t,
								initial,
								open,
								stepState: {
									get session() {
										return session;
									},
									set session(value) {
										session = value;
									},
									get clock() {
										return clock;
									},
									set clock(value) {
										clock = value;
									},
									get restored() {
										return restored;
									},
									set restored(value) {
										restored = value;
									},
								},
							});
						} else {
							const { action } = await prepareLegal({
								tableFor,
								game,
								cards,
								t,
								collectMove,
								press,
								controls,
								stepState: {
									get session() {
										return session;
									},
								},
							});
							// Reload after a selection or spoken reveal, or after Collect plays its card.
							await checkPartialGameFlashPickShow({
								game,
								action,
								open,
								stepState: {
									get partial() {
										return partial;
									},
									set partial(value) {
										partial = value;
									},
									get session() {
										return session;
									},
									set session(value) {
										session = value;
									},
								},
							});
						}
					}
					assert.ok(restored && partial);
					const t = session.table;
					assert.ok(t.report);
					const actual = structuredClone(t.report.places).map(
						({ seat, place, keys }) => [seat, place, keys[0]],
					);
					if (game === ladder) {
						assert.equal(t.report.reason, "top");
						assert.equal(actual[0][1], 1);
						assert.equal(actual[0][2], 5);
						assert.ok(actual[1][2] < 5);
					} else if (game === flash) {
						checkPoints({ caseFlashWorth, t, cards, actual });
					} else assert.equal(t.report.reason, "list-met");
					assert.ok(t.report.misses.length);
					assert.equal(storedSnapshot(store), null);
					assert.ok(
						areas.some((area) => history.buildAnsweredIds(area).length),
					);
				},
			);
		}
};
