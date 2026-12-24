// Every game has its own stable published reading path.

import { buildOpeningSettings } from "../../../../../../src/cloudforest/engine/offer.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveRulesFileName } from "../../../../../../src/cloudforest/features/rules/views/rules.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { resolveSelectedOffer } from "../../../../../../src/cloudforest/engine/offer.mjs";
import { forest } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import {
	buildCheckpointStore,
	card,
	makeSeats,
	storeFixture,
	storeSnapshot,
} from "../../../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	cards,
	game,
	hand,
	ladderCards,
	rule,
	shared,
} from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { defaultLengthOf } from "../../../../../fixtures/cloudforest/board-game-position.mjs";

const LADDER_MUST_ADMIT_SHEET_PATTERN = /ladder must admit the sheet length/;

it("keeps Flash's public Rules address stable", () => {
	assert.equal(resolveRulesFileName("flash"), "rules-flash.html");
});

// Rule sheets give the expected play through the public table actions.

startPageInputs();

// All seat counts offer the same heights in Ladder.
const expectedMenus = {
	collect: [
		[2, [3, 4, 5], 4],
		[3, [3, 4, 5], 4],
		[4, [3, 4, 5], 4],
	],
	ladder: [
		[1, [5, 10, 15], 10],
		[2, [5, 10, 15], 10],
		[3, [5, 10, 15], 10],
		[4, [5, 10, 15], 10],
	],
};

for (const [id, menus] of Object.entries(expectedMenus)) {
	for (const [seats, menu, defaultCount] of menus)
		it(
			id +
				" offers the rule choices and selects the default for " +
				seats +
				" seats",
			() => {
				const offer = resolveSelectedOffer({
					rule: rule(id),
					cards: id === "ladder" ? ladderCards : cards,
					seats,
					areas: ["one"],
					answerSeconds: 120,
				});
				assert.deepEqual(offer.counts, menu);
				assert.deepEqual(
					defaultLengthOf(id, offer),
					defaultCount === undefined
						? undefined
						: { unit: rule(id).unit, value: defaultCount },
				);
			},
		);
	for (const [seats, [length]] of menus)
		it(`${id} draws the first seat by lot across the table`, () => {
			const samples = 128;
			const starts = new Map();
			for (let seed = 0; seed < samples; seed++) {
				const { table } = game({
					id,
					seats,
					length,
					records: id === "ladder" ? ladderCards : cards,
					seed,
				});
				assert.equal(table.starter, table.turnSeat);
				starts.set(table.starter, (starts.get(table.starter) ?? 0) + 1);
			}
			assert.equal(starts.size, seats);
			for (const count of starts.values())
				assert.ok(
					Math.abs(count - samples / seats) <= samples / 8,
					String(count),
				);
		});
}

it("The answer timer defaults to two minutes and cannot be off: a game with no timer is refused, and a question runs out its time", () => {
	assert.equal(shared.timer.chosen, 120);
	assert.deepEqual(shared.timer.choices, [60, 120, 180]);
	assert.throws(
		() =>
			game({
				id: "ladder",
				seats: 1,
				length: 5,
				records: ladderCards,
				seed: 17,
				options: { answerSeconds: null },
			}),
		new RegExp(LADDER_MUST_ADMIT_SHEET_PATTERN),
	);
	const g = game({
		id: "ladder",
		seats: 1,
		length: 5,
		records: ladderCards,
		seed: 17,
		options: {
			answerSeconds: shared.timer.chosen,
		},
	});
	g.playCard();
	assert.equal(g.table.answerLeftMs, 120000);
	g.press(g.actions("clock")[0], 120001);
	assert.equal(g.table.question.judged, true);
});

it("Two cards that share a fact never enter the reserved stock together", () => {
	const fork = [
		card("a-b", { rests_on: ["a", "b"] }),
		card("a", { rests_on: ["a"] }),
		card("b", { rests_on: ["b"] }),
	];
	const g = game({
		id: "ladder",
		seats: 1,
		length: 5,
		records: [...fork, ...ladderCards.slice(0, 5)],
	});
	assert.ok(Object.hasOwn(g.table.ledger.questions, "a"));
	assert.ok(Object.hasOwn(g.table.ledger.questions, "b"));
	assert.equal(Object.hasOwn(g.table.ledger.questions, "a-b"), false);
});

it("An independent stock chooses among equally large pools by lot, and the same seed and history give the same game", () => {
	const eligible = [
		card("first", { rests_on: ["same"] }),
		card("second", { rests_on: ["same"] }),
		...ladderCards.slice(0, 8),
	];
	const history = { one: eligible.slice(0, 5).map(({ id }) => id) };
	const chosen = new Set();
	for (let seed = 0; seed < 64; seed++) {
		const next = game({
			id: "ladder",
			seats: 1,
			length: 5,
			records: eligible,
			seed,
		});
		const again = game({
			id: "ladder",
			seats: 1,
			length: 5,
			records: eligible,
			seed,
		});
		const seen = game({
			id: "ladder",
			seats: 1,
			length: 5,
			records: eligible,
			seed,
			options: { histories: history },
		});
		const seenAgain = game({
			id: "ladder",
			seats: 1,
			length: 5,
			records: eligible,
			seed,
			options: {
				histories: history,
			},
		});
		assert.deepEqual(again.table, next.table);
		assert.deepEqual(seenAgain.table, seen.table);
		const pair = Object.keys(next.table.ledger.questions).filter((id) =>
			["first", "second"].includes(id),
		);
		assert.equal(pair.length, 1, `seed ${seed}`);
		chosen.add(pair[0]);
	}
	assert.deepEqual(chosen, new Set(["first", "second"]));
});

it("Among equally large pools the stock takes the one with more unanswered cards, and asks unanswered cards before answered ones", () => {
	const eligible = [
		card("first", { rests_on: ["same"] }),
		card("second", { rests_on: ["same"] }),
		...ladderCards.slice(0, 8),
	];
	const answered = ["first", ...eligible.slice(2, 5).map(({ id }) => id)];
	for (let seed = 0; seed < 64; seed++) {
		const position = game({
			id: "ladder",
			seats: 1,
			length: 5,
			records: eligible,
			seed,
			options: {
				histories: { one: answered },
			},
		});
		const { table } = position;
		assert.ok(Object.hasOwn(table.ledger.questions, "second"), `seed ${seed}`);
		assert.equal(
			Object.hasOwn(table.ledger.questions, "first"),
			false,
			`seed ${seed}`,
		);
		const dealt = hand(table, table.starter);
		assert.equal(dealt.length, 6);
		const action = position
			.actions("play")
			.find(({ id }) => table.cardPlaces[id].kind === "number");
		position.press(action);
		assert.ok(!answered.includes(position.table.question.id), `seed ${seed}`);
	}
});

for (const id of ["collect", "ladder"]) {
	for (const [label, damage] of [
		[
			"preceding payload version",
			(table) => {
				table.v--;
			},
		],
		[
			"foreign question mode",
			(table) => {
				table.question.mode = "flash";
			},
		],
		...(id === "ladder"
			? [
					[
						"invalid height",
						(table) => {
							table.height = 9;
						},
					],
					[
						"wrong completed turn count",
						(table) => {
							table.completedTurns = 3;
						},
					],
					[
						"wrong acting seat",
						(table) => {
							table.turnSeat = table.seats.find(
								(seat) => seat.id !== table.turnSeat,
							).id;
						},
					],
				]
			: [
					[
						"an old round field",
						(table) => {
							table.round = 5;
						},
					],
					[
						"wrong completed turn count",
						(table) => {
							table.completedTurns = 3;
						},
					],
					[
						"a stored exchange",
						(table) => {
							table.collect.exchange = null;
						},
					],
				]),
		[
			"missing stock ID",
			(table) => {
				table.zones.deck.pop();
			},
		],
		[
			"stock spent before a turn can consume it",
			(table) => {
				table.zones.spent ??= [];
				table.zones.spent.push(...table.zones.deck.splice(0));
			},
		],
		[
			"missing question",
			(table) => {
				table.question = null;
			},
		],
		[
			"missing verdict picks",
			(table) => {
				Reflect.deleteProperty(table.results[0], "picks");
			},
		],
		[
			"missing visibility",
			(table) => {
				Reflect.deleteProperty(table, "visible");
			},
		],
	])
		it(`${id} refuses a current checkpoint with ${label}`, () => {
			const g = game({
				id,
				seats: 2,
				length: id === "ladder" ? 5 : 10,
				records: id === "ladder" ? ladderCards : cards,
				seed: 17,
			});
			g.playCard();
			if (label === "missing verdict picks") g.answer("right");
			assert.equal(g.engine.isCheckpointValid(g.table), true);
			const store = storeFixture();
			const keeper = buildCheckpointStore({
				store,
				isCheckpointValid: g.engine.isCheckpointValid,
				exclusive: (operation) => operation(),
			});
			const damaged = structuredClone(g.table);
			damage(damaged);
			storeSnapshot(store, damaged);
			assert.deepEqual(keeper.loadPlayCheckpoint(), {
				table: null,
				events: [],
			});
			assert.deepEqual(keeper.loadPlayCheckpoint(), {
				table: null,
				events: [],
			});
		});
}

for (const [id, length] of [
	["collect", 10],
	["ladder", 5],
])
	it(`${id} resumes the accepted phase and settles a restored question once`, () => {
		const g = game({
			id,
			seats: 2,
			length,
			records: id === "ladder" ? ladderCards : cards,
			seed: id === "collect" ? 0 : 17,
		});
		const store = storeFixture();
		const keeper = buildCheckpointStore({
			store,
			isCheckpointValid: g.engine.isCheckpointValid,
			exclusive: (operation) => operation(),
		});
		function reopen() {
			const before = g.table;
			storeSnapshot(store, before);
			const { table, events } = keeper.loadPlayCheckpoint();
			assert.deepEqual(events, []);
			assert.deepEqual(table, {
				...before,
				runningSince: null,
				covers: ["pause"],
			});
			g.loadPlayCheckpoint(table);
			g.choose("resume");
		}
		reopen();
		g.playCard();
		if (id === "collect")
			assert.ok(
				g.table.zones[`hand:${g.table.turnSeat}`].includes(
					g.table.question.placeId,
				),
			);
		reopen();
		g.choose("show");
		reopen();
		g.press(g.actions("mark").find((action) => action.outcome === "right"));
		reopen();
		assert.equal(g.actions("mark").length, 0);
		assert.equal(g.table.results.length, 1);
		g.choose("next");
		assert.equal(g.table.results.length, 1);
	});

it("A saved setting from the preceding setup falls back to the sheet default when it is unavailable", async () => {
	const { buildTableSettings: settings } = await import(
		"../../../../../../src/cloudforest/adapters/table-settings.mjs"
	);
	const previous = {
		v: 1,
		shared: { seats: makeSeats(4) },
		games: { collect: { length: { unit: "rounds", value: 5 } } },
	};
	const offers = resolveSelectedOffer({
		rule: rule("collect"),
		cards,
		seats: 4,
		answerSeconds: 120,
	});
	const draft = settings({
		store: { getItem: () => JSON.stringify(previous) },
	}).buildNewTableSettings(
		buildOpeningSettings({
			game: "collect",
			rule: rule("collect"),
			names: forest.names,
			areas: ["one"],
			shared,
			offer: offers,
		}),
	);
	assert.equal(draft.length, undefined);
	assert.equal(draft.captionShown, undefined);
});
