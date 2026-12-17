// The choices of the question window as the table's view draws them: the mark of each by the number of right answers, the
// count to pick, and the choices left when the picks are made.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { boardView } from "../../../src/cloudforest/features/table/views/board-view.mjs";

import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { startBoardGame, makeDeck } from "./board-game-position.mjs";

const CHOICES = ["a", "b", "c"];
const card = {
	id: "card",
	suit: "what",
	kind: "which",
	rank: "5",
	print: "low",
	family: "pick-type",
	stripHidden: false,
	page: {
		service: "Service",
		prompt: { ask: "Which?", clue: "" },
		soup: [],
		soupNames: [],
		sources: ["https://example.com/guide"],
	},
	choiceLabels: { a: "A", b: "B", c: "C" },
	right: ["a"],
};
const word = (key, slots) =>
	key === "question.pickCount" ? "Pick " + slots.n : key;
function questionBody({ required, picks = [], confirmable = false }) {
	const question = {
		id: card.id,
		mode: "pick",
		choices: CHOICES,
		required,
		picks,
		revealed: false,
		judged: false,
	};
	const legal =
		required > 1 && picks.length === required
			? CHOICES.filter((choice) => picks.includes(choice))
			: CHOICES;
	const actions = [
		...legal.map((choice) => ({ type: "pick", choice })),
		...(confirmable ? [{ type: "confirm" }] : []),
	];
	const view = boardView({
		table: { game: "collect", question, results: [] },
		actions,
		cards: new Map([[card.id, card]]),
		names: {},
		word,
		escape: String,
		render: (parts) => parts,
	});
	return view.question();
}
const countOf = (markup, pattern) => (markup.match(pattern) ?? []).length;

describe("The choices of the question window", () => {
	it("are radio marks for a question of one answer, with no count to pick", () => {
		const { body } = questionBody({ required: 1 });
		assert.equal(countOf(body, /role="radio"/g), CHOICES.length);
		assert.equal(countOf(body, /role="checkbox"/g), 0);
		assert.ok(!body.includes("pick-count"));
	});

	it('are check box marks for a question of two answers, with "Pick 2" before them', () => {
		const { body } = questionBody({ required: 2 });
		assert.equal(countOf(body, /role="checkbox"/g), CHOICES.length);
		assert.equal(countOf(body, /role="radio"/g), 0);
		assert.match(body, /<p class="pick-count"[^>]*>Pick 2<\/p>/);
		assert.ok(
			body.indexOf("pick-count") < body.indexOf('class="choices'),
			"the count stands before the choices",
		);
	});

	it("leave a third pick impossible: with two picked the other is disabled and the picked two stay open to be put back", () => {
		const { body } = questionBody({ required: 2, picks: ["a", "b"] });
		const buttons = body.match(/<button[^>]*>/g);
		assert.equal(buttons.length, CHOICES.length);
		const disabled = buttons.filter((button) => / disabled /.test(button));
		assert.equal(disabled.length, 1);
		assert.match(disabled[0], /aria-labelledby="board-choice-2"/);
		assert.equal(countOf(body, /aria-checked="true"/g), 2);
	});

	it("leave every choice open while fewer than the right count are picked", () => {
		const { body } = questionBody({ required: 2, picks: ["a"] });
		assert.equal(countOf(body, / disabled /g), 0);
		assert.equal(countOf(body, /aria-checked="true"/g), 1);
	});

	it("offer the action only once the right count is picked", () => {
		const unavailable = questionBody({
			required: 2,
			picks: ["a"],
			confirmable: false,
		}).actions;
		const available = questionBody({
			required: 2,
			picks: ["a", "b"],
			confirmable: true,
		}).actions;
		assert.match(available, /data-label="common.choose"/);
		assert.match(unavailable, /disabled aria-disabled="true"/);
		assert.ok(!/disabled/.test(available));
	});

	it("puts the quiet Missed action before the main Right action when judging a spoken answer", () => {
		const question = {
			id: card.id,
			mode: "aloud",
			picks: [],
			revealed: true,
			judged: false,
		};
		const actions = [
			{ type: "mark", outcome: "right" },
			{ type: "mark", outcome: "wrong" },
		];
		const view = boardView({
			table: { game: "last-card", question, results: [] },
			actions,
			cards: new Map([[card.id, card]]),
			names: {},
			word,
			knowsWord: () => false,
			escape: String,
			render: (parts) => parts,
		});
		const { actions: footer } = view.question();
		assert.deepEqual(
			[...footer.matchAll(/class="([^"]+)" data-verdict-pick="([^"]+)"/g)].map(
				([, classes, outcome]) => [outcome, classes],
			),
			[
				["wrong", "action-button quiet-button"],
				["right", "action-button"],
			],
		);
	});
});

describe("The table’s pick actions", () => {
	it("AF.01 a full pick-two question refuses a third choice without changing the table", () => {
		const cards = makeDeck(80).map((record) => ({
			...record,
			right: ["first", "second"],
			choiceVersion: 2,
		}));
		const position = startBoardGame(ladder, { cards, count: 5, way: "pick" });
		position.act("play");
		position.act("pick", { choice: "second" });
		position.act("pick", { choice: "first" });
		const full = position.table;
		const before = structuredClone(full);
		const extra = full.question.choices.find(
			(choice) => !full.question.picks.includes(choice),
		);
		const rejected = position.engine.step(full, {
			type: "pick",
			choice: extra,
			id: full.question.id,
			seat: full.turnSeat,
			tableId: full.tableId,
			revision: full.revision,
			now: 0,
		});
		assert.deepEqual(rejected.events, []);
		assert.equal(rejected.table, full);
		assert.deepEqual(full, before);
		assert.deepEqual(
			position.actions("pick").map((action) => action.choice),
			full.question.choices.filter((choice) =>
				full.question.picks.includes(choice),
			),
		);
		position.act("pick", { choice: "second" });
		assert.deepEqual(position.table.question.picks, ["first"]);
		assert.equal(position.actions("confirm").length, 0);
		position.act("pick", { choice: "second" });
		const confirm = position.actions("confirm")[0];
		position.act("confirm");
		assert.equal(
			position.events.filter((event) => event.type === "verdict").length,
			1,
		);
		assert.deepEqual(
			position.engine.step(position.table, {
				...confirm,
				tableId: full.tableId,
				revision: full.revision,
				now: 0,
			}).events,
			[],
		);
	});

	it("AF.01 a restored full question keeps the same removable picks", async () => {
		const cards = makeDeck(80).map((record) => ({
			...record,
			right: ["first", "second"],
			choiceVersion: 2,
		}));
		const position = startBoardGame(ladder, { cards, count: 5, way: "pick" });
		position.act("play");
		position.act("pick", { choice: "second" });
		position.act("pick", { choice: "first" });
		const { table: paused } = await position.restore();
		assert.deepEqual(paused.covers, ["pause"]);
		const { table: resumed } = position.engine.step(paused, {
			type: "resume",
			tableId: paused.tableId,
			revision: paused.revision,
			now: 0,
		});
		assert.deepEqual(resumed.question.picks, ["second", "first"]);
		assert.deepEqual(
			position.engine
				.legalActions(resumed)
				.filter((action) => action.type === "pick")
				.map((action) => action.choice),
			resumed.question.choices.filter(
				(choice) => choice === "first" || choice === "second",
			),
		);
	});

	it("AF.01 a single answer can be replaced before confirming", () => {
		const position = startBoardGame(ladder, { count: 5, way: "pick" });
		position.act("play");
		const [first, second] = position.table.question.choices;
		position.act("pick", { choice: first });
		position.act("pick", { choice: second });
		assert.deepEqual(position.table.question.picks, [second]);
		assert.equal(position.actions("confirm").length, 1);
	});
});
