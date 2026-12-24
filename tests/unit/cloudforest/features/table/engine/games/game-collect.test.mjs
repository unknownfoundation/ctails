// Collect, from its rules: a seat plays a card it does not need from its hand and answers it. A right answer sends the card
// to the pile and the seat presses the deck for its top card; a wrong or late answer keeps the card for another question.
// A seat finishes when its hand fills its list of different services; a joker fills any one missing place.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	savedCollect,
	savedEngine,
} from "../../../../../../support/cloudforest/saved-collect-position.mjs";
import {
	collectGame as collect,
	calculateCollectProgress as collectProgress,
	buildCollectStandings as collectStandings,
} from "../../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { tableSceneFor } from "../../../../../../support/cloudforest/scene-fixture.mjs";
import {
	card,
	makeSeats,
} from "../../../../../../support/cloudforest/fixtures.mjs";
import {
	hand,
	rule,
	shared,
} from "../../../../../../support/cloudforest/sheet-table.mjs";
const SEED = 17;
const CLOCK_START = 101;
const ANSWER_SECONDS = 120;
const services = [
	"birch",
	"oak",
	"fir",
	"cedar",
	"larch",
	"alder",
	"elm",
	"ash",
	"beech",
	"maple",
	"pine",
	"yew",
];
const AREAS = ["one", "two"];
const BANDS = { simple: "low", middle: "court", hard: "ace" };
const QUESTIONS_PER_SERVICE = 8;
const records = services.flatMap((service, index) =>
	Object.entries(BANDS).flatMap(([type, band]) =>
		Array.from({ length: QUESTIONS_PER_SERVICE }, (_, question) =>
			card(service + "-" + type + "-" + question, {
				service,
				band,
				area: AREAS[index % AREAS.length],
				hasServiceIcon: true,
			}),
		),
	),
);
const settings = rule("collect");
function game({
	size = 2,
	cards = records,
	seed = SEED,
	rule = settings,
	services,
} = {}) {
	const engine = tableEngine({
		cards,
		areaOrder: AREAS,
		game: collect,
		rule,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "collect",
	});
	const input = { seed, tableId: "collect-test", now: CLOCK_START };
	let position = engine.start(
		{
			game: "collect",
			seats: makeSeats(size),
			way: "aloud",
			answerSeconds: ANSWER_SECONDS,
			areas: AREAS,
			services,
		},
		input,
	);
	assert.ok(position.table, "the deal is admitted");
	const actions = (type) =>
		engine
			.listLegalActions(position.table)
			.filter((action) => !type || action.type === type);
	function move(
		type,
		fields = {},
		now = position.table.runningSince ?? CLOCK_START,
	) {
		const action = actions(type).find((row) =>
			Object.entries(fields).every(([key, value]) => row[key] === value),
		);
		assert.ok(action, "expected legal " + type + " " + JSON.stringify(fields));
		position = engine.applyTableAction(position.table, {
			...action,
			tableId: input.tableId,
			revision: position.table.revision,
			now,
		});
		return position.table;
	}
	function answer(outcome) {
		if (outcome === "late")
			return move(
				"clock",
				{},
				position.table.runningSince + position.table.answerLeftMs,
			);
		move("show");
		return move("mark", { outcome });
	}
	return {
		engine,
		actions,
		move,
		answer,
		get table() {
			return position.table;
		},
		get events() {
			return position.events;
		},
	};
}

// plays the mover's first card and answers it, and returns the card played
function playAndAnswer(match, outcome) {
	const [first] = match.actions("play");
	match.move("play", { id: first.id });
	match.answer(outcome);
	match.move("next");
	return first.id;
}
describe("Collect", () => {
	it("admits a question about another service and a place without a service", () => {
		assert.equal(
			collect.acceptsQuestion({ service: "fir" }, { service: "birch" }),
			true,
		);
		assert.equal(
			collect.acceptsQuestion({ service: "fir" }, { service: "fir" }),
			false,
		);
		assert.equal(collect.acceptsQuestion({}, {}), true);
	});

	it("emits a deal receipt for every card placed in a player's opening hand", () => {
		const { table, events } = game();
		const dealt = events.filter(({ type }) => type === "cardDealt");
		for (const { id } of table.seats)
			assert.deepEqual(
				dealt.filter(({ seat }) => seat === id).map((event) => event.id),
				table.zones["hand:" + id],
			);
	});

	it("refuses a checkpoint whose Collect list is missing or malformed", () => {
		const { table } = game();
		const input = { askable: () => true, offer: { pool: records } };
		const seat = table.turnSeat;
		assert.equal(collect.isGamePositionValid(table, input), true);
		for (const changed of [
			undefined,
			{ aims: null },
			{ aims: table.collect.aims, extra: true },
			{ targets: table.collect.aims },
			{ aims: { ...table.collect.aims, [seat]: "mistake" } },
			{ aims: { ...table.collect.aims, [seat]: [] } },
		])
			assert.equal(
				collect.isGamePositionValid({ ...table, collect: changed }, input),
				false,
			);
	});

	it("refuses a new opening when both lists would need a sixth spare per seat", () => {
		const draft = {
			game: "collect",
			seats: makeSeats(2),
			way: "aloud",
			areas: ["one"],
			services: 3,
			answerSeconds: ANSWER_SECONDS,
		};
		assert.deepEqual(
			savedEngine().start(draft, {
				seed: SEED,
				tableId: "new-collect",
				now: CLOCK_START,
			}),
			{ table: null, events: [] },
		);
	});

	it("refuses the same saved deal when one physical card is missing", () => {
		const saved = savedCollect();
		delete saved.cardPlaces[saved.zones.deck.pop()];
		assert.equal(savedEngine().isCheckpointValid(saved), false);
	});

	it("defaults to four services and keeps the selected kit in a saved table", () => {
		assert.equal(Object.values(game().table.collect.aims)[0].length, 4);
		for (const [services, simple] of [
			[3, 1],
			[4, 2],
			[5, 3],
		])
			for (const size of [2, 3, 4]) {
				const match = game({ size, services });
				const { table } = match;
				assert.deepEqual(table.rules.game.targetKitByType, {
					simple,
					middle: 1,
					hard: 1,
				});
				for (const { id } of table.seats) {
					const list = table.collect.aims[id];
					const opening = hand(table, id).map((card) => table.cardPlaces[card]);
					assert.equal(new Set(list).size, services);
					assert.equal(opening.length, 6);
					assert.ok(
						opening.every(
							(place) =>
								place.kind !== "joker" && !list.includes(place.service),
						),
					);
				}
				assert.equal(match.engine.isCheckpointValid(table), true);
				const fault = structuredClone(table);
				fault.collect.aims[fault.turnSeat][1] =
					fault.collect.aims[fault.turnSeat][0];
				assert.equal(match.engine.isCheckpointValid(fault), false);
			}
	});

	it("deals every seat a list of four different services and a hand at random from one shuffled deck of every list's cards and the jokers", () => {
		const match = game({ size: 2 });
		const { table } = match;
		const {
			fixedListEntries,
			handSize,
			entryCopies,
			spareCardsPerSeat,
			jokerCount,
		} = table.rules.game;
		const all = Object.keys(table.cardPlaces).map((id) => table.cardPlaces[id]);
		assert.equal(
			all.length,
			table.seats.length *
				(fixedListEntries * entryCopies + spareCardsPerSeat) +
				jokerCount,
		);
		const listed = new Set(
			table.seats.flatMap(({ id }) => table.collect.aims[id]),
		);
		assert.equal(
			all.filter(
				(place) => place.kind !== "joker" && !listed.has(place.service),
			).length,
			table.seats.length * spareCardsPerSeat,
			"every seat brings its spare cards",
		);
		assert.equal(
			all.filter((place) => place.kind === "joker").length,
			jokerCount,
		);
		for (const { id } of table.seats) {
			const list = table.collect.aims[id];
			assert.equal(list.length, fixedListEntries);
			assert.equal(
				new Set(list).size,
				fixedListEntries,
				"a list holds different services",
			);
			assert.equal(hand(table, id).length, handSize);
			assert.equal(match.engine.isCheckpointValid(table), true);
			for (const service of list)
				assert.equal(
					all.filter((place) => place.service === service).length,
					entryCopies,
					service,
				);
		}
	});

	it("uses the five-spare deck when overlapping lists leave enough eligible cards", () => {
		const cards = records.filter((record) =>
			services.slice(0, 7).includes(record.service),
		);
		const match = game({ size: 2, cards });
		const { table } = match;
		assert.equal(new Set(Object.values(table.collect.aims).flat()).size, 7);
		assert.deepEqual(
			table.seats.map(({ id }) => hand(table, id).length),
			[6, 6],
		);
		assert.equal(table.zones.deck.length, 18);
		assert.equal(match.engine.isCheckpointValid(table), true);
	});

	for (const size of [2, 3, 4]) {
		it(
			"opens " +
				size +
				" seats with six cards, no matched places and no jokers across 40 seeds",
			() => {
				const selections = [
					records,
					records.filter((record) =>
						services.slice(0, 5).includes(record.service),
					),
				];
				for (const cards of selections)
					for (let seed = 1; seed <= 40; seed++) {
						const match = game({ size, cards, seed });
						const { table } = match;
						for (const { id } of table.seats) {
							const places = hand(table, id).map(
								(card) => table.cardPlaces[card],
							);
							assert.equal(places.length, 6);
							assert.deepEqual(
								collectProgress(table.collect.aims[id], places),
								[false, false, false, false],
								"seed " + seed + ", seat " + id,
							);
							assert.ok(
								places.every((place) => place.kind !== "joker"),
								"seed " + seed + ", seat " + id,
							);
						}
						assert.equal(match.engine.isCheckpointValid(table), true);
					}
			},
		);
	}

	it("passes over forbidden cards in order and leaves the plain shuffled deal available", () => {
		const restricted = game().table;
		const plain = game({
			rule: { ...settings, restrictOpeningHand: false },
		}).table;
		const deck = [
			...plain.seats.flatMap(({ id }) => hand(plain, id)),
			...plain.zones.deck,
		];
		for (const { id } of restricted.seats) {
			const expected = [];
			while (expected.length < 6) {
				const eligible = deck.findIndex((card) => {
					const place = plain.cardPlaces[card];
					return (
						place.kind !== "joker" &&
						!restricted.collect.aims[id].includes(place.service)
					);
				});
				assert.ok(eligible >= 0);
				expected.push(...deck.splice(eligible, 1));
			}
			assert.deepEqual(hand(restricted, id), expected);
		}
		assert.deepEqual(restricted.zones.deck, deck);
		assert.deepEqual(restricted.cardPlaces, plain.cardPlaces);
		assert.ok(
			plain.seats.some(({ id }) =>
				hand(plain, id).some(
					(card) =>
						plain.cardPlaces[card].kind === "joker" ||
						plain.collect.aims[id].includes(plain.cardPlaces[card].service),
				),
			),
		);
	});

	it("restores a saved Collect hand dealt before the restriction was added", () => {
		const { restrictOpeningHand, ...previous } = settings;
		const match = game({ rule: previous, services: 5 });
		const opening = structuredClone(match.table);
		assert.equal(game().engine.isCheckpointValid(opening), true);
		const changed = structuredClone(opening);
		changed.rules.game.restrictOpeningHand = restrictOpeningHand;
		assert.equal(game().engine.isCheckpointValid(changed), false);
	});

	it("offers the mover every card of its own hand to play, and no other source", () => {
		const match = game();
		const { table } = match;
		// the covers and the clock are the table's own; of the game's actions, only plays are offered
		const covers = new Set(["pause", "hide", "sleep", "clock"]);
		assert.deepEqual(
			match
				.actions()
				.map((action) => action.type)
				.filter((type) => !covers.has(type)),
			Array(table.rules.game.handSize).fill("play"),
		);
		assert.deepEqual(
			match
				.actions("play")
				.map((action) => action.id)
				.sort(),
			[...hand(table, table.turnSeat)].sort(),
		);
	});

	it("keeps a played card in the hand while its question about another service is open", () => {
		const match = game();
		const readTableTurnSeat = match.table.turnSeat;
		const [first] = match.actions("play");
		match.move("play", { id: first.id });
		const { table } = match;
		assert.ok(hand(table, readTableTurnSeat).includes(first.id));
		assert.equal(table.question.placeId, first.id);
		const asked = table.ledger.questions[table.question.id];
		assert.notEqual(asked.service, table.cardPlaces[first.id].service);
	});

	it("sends a card answered right to the pile, owes the deck's top with the arrow and the light on the deck, then passes the turn", () => {
		const match = game();
		const readTableTurnSeat = match.table.turnSeat;
		const top = match.table.zones.deck[0];
		const played = playAndAnswer(match, "right");
		let { table } = match;
		assert.equal(table.phase, "owing");
		assert.ok(!hand(table, readTableTurnSeat).includes(played));
		assert.equal(table.zones.pile.at(-1), played);
		assert.equal(
			hand(table, readTableTurnSeat).length,
			table.rules.game.handSize - 1,
		);
		assert.deepEqual(
			match.actions().filter((action) => action.type === "draw").length,
			1,
		);
		const scene = tableSceneFor(
			table,
			match.engine.listLegalActions(table),
			match.events,
		);
		assert.equal(scene.deckArrow, true);
		assert.equal(scene.lights.deck, true);
		match.move("draw");
		table = match.table;
		assert.ok(hand(table, readTableTurnSeat).includes(top));
		assert.equal(
			hand(table, readTableTurnSeat).length,
			table.rules.game.handSize,
		);
		assert.notEqual(table.turnSeat, readTableTurnSeat);
	});

	for (const outcome of ["wrong", "late"]) {
		it(
			"keeps a card answered " +
				outcome +
				" in the hand, burns the deck's top so the decks still run out, and passes the turn",
			() => {
				const match = game();
				const readTableTurnSeat = match.table.turnSeat;
				const [top, ...rest] = match.table.zones.deck;
				const held = [...hand(match.table, readTableTurnSeat)];
				const played = playAndAnswer(match, outcome);
				const { table } = match;
				assert.ok(hand(table, readTableTurnSeat).includes(played));
				assert.deepEqual(hand(table, readTableTurnSeat), held);
				assert.deepEqual(table.zones.deck, rest);
				assert.deepEqual(table.zones.pile, [top]);
				assert.notEqual(table.turnSeat, readTableTurnSeat);
			},
		);
	}

	it("asks another question when a missed card is played again", () => {
		const match = game({ size: 2 });
		const readTableTurnSeat = match.table.turnSeat;
		const [first] = match.actions("play");
		match.move("play", { id: first.id });
		const asked = match.table.question.id;
		match.answer("wrong");
		match.move("next");
		const other = match.actions("play")[0];
		match.move("play", { id: other.id });
		match.answer("wrong");
		match.move("next");
		assert.equal(match.table.turnSeat, readTableTurnSeat);
		match.move("play", { id: first.id });
		assert.notEqual(match.table.question.id, asked);
	});

	it("lets a joker fill any one missing place, and only one", () => {
		const joker = { kind: "joker" };
		assert.deepEqual(
			collectProgress(["a", "b", "c"], [{ service: "a" }, joker]),
			[true, true, false],
		);
		assert.deepEqual(
			collectProgress(["a", "b", "c"], [joker, joker, { service: "c" }]),
			[true, true, true],
		);
		assert.deepEqual(collectProgress(["a", "b", "c"], [{ service: "x" }]), [
			false,
			false,
			false,
		]);
	});

	it("finishes the seat whose drawn card fills its list, lets the seats before the starter's next turn play, then ranks by places filled and right answers", () => {
		const match = game({ size: 3 });
		const { table } = match;
		const readTableTurnSeat = table.turnSeat;
		const list = table.collect.aims[readTableTurnSeat];
		// the mover lacks one service and the deck's top fills that place
		const held = hand(table, readTableTurnSeat);
		const missing = list[4];
		held.slice(0, 4).forEach((id, index) => {
			table.cardPlaces[id] = {
				...table.cardPlaces[id],
				service: list[index],
				kind: "number",
			};
		});
		held.slice(4).forEach((id) => {
			table.cardPlaces[id] = {
				...table.cardPlaces[id],
				service: "pine",
				kind: "number",
			};
		});
		const top = table.zones.deck[0];
		table.cardPlaces[top] = {
			...table.cardPlaces[top],
			service: missing,
			kind: "number",
		};
		match.move("play", { id: held[4] });
		match.answer("right");
		match.move("next");
		match.move("draw");
		assert.deepEqual(match.table.finishingRound.reached, [readTableTurnSeat]);
		while (!match.table.endReason) playAndAnswer(match, "wrong");
		assert.equal(match.table.endReason, "list-met");
		const report = match.table.report.places;
		assert.equal(report.find((row) => row.seat === readTableTurnSeat).place, 1);
		const standings = collectStandings(match.table);
		assert.equal(
			standings.find((row) => row.seat === readTableTurnSeat).keys[0],
			list.length,
		);
	});

	for (const outcome of ["right", "wrong"]) {
		it(
			"ends at a table that always answers " +
				outcome +
				", by a list met or by the last deck running out",
			() => {
				const match = game({ size: 2 });
				let turns = 0;
				while (!match.table.endReason && turns < 2000) {
					if (match.table.phase === "owing") match.move("draw");
					else playAndAnswer(match, outcome);
					turns++;
				}
				// a table that never answers right fills no list, so only the decks can end it
				if (outcome === "wrong")
					assert.equal(match.table.endReason, "decks-spent");
				else
					assert.ok(
						["list-met", "decks-spent"].includes(match.table.endReason),
						String(match.table.endReason),
					);
				assert.equal(match.table.report.places.length, 2);
			},
		);
	}

	it("refuses a table whose hand lost a card outside the deck's owed press", () => {
		const match = game();
		const { table } = match;
		const broken = structuredClone(table);
		broken.zones.pile.push(broken.zones["hand:" + broken.turnSeat].pop());
		assert.equal(match.engine.isCheckpointValid(table), true);
		assert.equal(match.engine.isCheckpointValid(broken), false);
	});
});
