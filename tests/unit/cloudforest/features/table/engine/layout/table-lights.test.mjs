// The table's light names where a press is wanted. A bright pool lies on every hand whose cards can be pressed and on
// the deck when it can be pressed; a dim pool lies on the seat in turn when its own cards wait. Each game is played through
// at two to four seats and every resting state is held to the rule of its phase, and the pools to their places.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTableLights as tableLights } from "../../../../../../../src/cloudforest/features/table/engine/layout/table-lights.mjs";
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import { tableLayout as config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	TALL as desktopLayoutTall,
	LOW as desktopLayoutLow,
	turnLayout as desktopLayoutTurnLayout,
	handCases as desktopLayoutHandCases,
} from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { calculateTableLayout } from "../../../../../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { tableSceneFor } from "../../../../../../fixtures/cloudforest/scene-fixture.mjs";
import {
	game,
	hand,
} from "../../../../../../fixtures/cloudforest/sheet-table.mjs";
import { compareAsText } from "../../../../../../support/compare-as-text.mjs";

const prepareTableActions = ({ match, id, seats, stepState }) => {
	const table = match.table,
		actions = match.engine.listLegalActions(table);
	const scene = tableSceneFor(table, actions, match.events);
	const expected = expectedPlaces(table, actions);
	const label = `${id} ${seats} step ${stepState.step} ${table.phase}`;
	assert.deepEqual(
		[...scene.lights.seats].sort(compareAsText),
		[...expected.seats].sort(compareAsText),
		`${label}: bright hands`,
	);
	assert.equal(scene.lights.deck, expected.deck, `${label}: the deck`);
	assert.equal(
		scene.lights.actor,
		scene.signals.inTurn,
		`${label}: the seat in turn`,
	);
	if (scene.deckArrow)
		assert.equal(
			scene.lights.deck,
			true,
			`${label}: an arrow without the light`,
		);
	const { layout, places, pools } = lightsOf(table, scene);
	assert.equal(
		new Set(pools.map((pool) => pool.key)).size,
		pools.length,
		`${label}: one pool a place`,
	);
	return { label, layout, places, pools };
};

const preparePlacesSeatsPoolPoolsFind = ({
	places,
	pools,
	layout,
	label,
	stepState,
}) => {
	for (const at of places.seats) {
		const pool = pools.find((targetRow) => targetRow.key === `hand:${at}`);
		if (!layout.seats[at].lane) continue;
		assert.ok(pool?.bright, `${label}: no bright pool on hand ${at}`);
		const row = layout.seats[at].count ? layout.seats[at].row : null;
		if (row)
			assert.ok(
				Math.abs(pool.x - (row.x + row.width / 2)) < 1e-6 &&
					Math.abs(pool.y - (row.y + row.height / 2)) < 1e-6,
				`${label}: the pool is off its hand`,
			);
		stepState.brightHands++;
	}
	const actorPool = pools.find((row) => row.key === `hand:${places.actor}`);
	if (
		places.actor >= 0 &&
		!places.seats.includes(places.actor) &&
		layout.seats[places.actor]?.lane
	) {
		assert.ok(
			actorPool && !actorPool.bright,
			`${label}: the waiting seat in turn is not dim`,
		);
		stepState.dimActors++;
	}
	const deckPool = pools.find((row) => row.key === "deck");
	assert.equal(Boolean(deckPool), places.deck, `${label}: the deck pool`);
	if (deckPool) {
		assert.equal(deckPool.bright, true, `${label}: a dim deck`);
		stepState.deckLights++;
	}
	const allowed = new Set([
		...places.seats.map((at) => `hand:${at}`),
		`hand:${places.actor}`,
		"deck",
	]);
	return { allowed };
};

startPageInputs();

const BOX = { width: 1440, height: 847 };
const STEPS = 400;
const WINDOW_PHASES = new Set(["question", "shown", "judged"]);
const PRIORITY = ["play", "remove", "nameSuit", "draw", "show", "mark", "next"];

// the seats whose hands the rules of this phase give a press to, and whether the deck takes one
function expectedPlaces(table, actions) {
	const seat = table.turnSeat;
	if (table.covers.length || WINDOW_PHASES.has(table.phase) || table.question)
		return { seats: [], deck: false };
	const types = new Set(actions.map((action) => action.type));
	const deck = types.has("draw");
	const own = ["play", "remove"].some((type) => types.has(type));
	return { seats: own ? [seat] : [], deck };
}

function choose(match, step) {
	const actions = match.engine.listLegalActions(match.table);
	// a draw now and then, where a seat may draw, so the walk meets the deck as a place to press
	const draw = actions.find((action) => action.type === "draw");
	if (draw && step % 4 === 0) return draw;
	for (const type of PRIORITY) {
		const options = actions.filter((action) => action.type === type);
		if (!options.length) continue;
		if (type === "mark")
			return (
				options.find(
					(action) => action.outcome === (step % 3 ? "right" : "wrong"),
				) ?? options[0]
			);
		return options[step % options.length];
	}
	return null;
}

function lightsOf(table, scene) {
	const order = table.seats.map(({ id }) => id);
	const index = (id) => order.indexOf(id);
	const counts = order.map((id) => hand(table, id)?.length ?? 0);
	const layout = calculateTableLayout(config, {
		game: table.game,
		seatCount: order.length,
		box: BOX,
		turn: index(table.turnSeat),
		counts,
	});
	const places = {
		actor: index(scene.lights.actor),
		seats: scene.lights.seats.map(index),
		deck: scene.lights.deck,
	};
	return { layout, places, pools: tableLights(config, layout, places) };
}

describe("The table light", () => {
	for (const id of ["last-card", "ladder", "collect"])
		for (const seats of [2, 3, 4]) {
			it(
				id +
					" with " +
					seats +
					" seats lights every hand and the deck a press is wanted on, and dims the seat in turn that waits",
				() => {
					const match = game({
						id,
						seats,
						length: id === "ladder" ? 15 : undefined,
					});
					let states = 0,
						brightHands = 0,
						dimActors = 0,
						deckLights = 0;
					for (let step = 0; step < STEPS && !match.table.report; step++) {
						const { label, layout, places, pools } = prepareTableActions({
							match,
							id,
							seats,
							stepState: {
								get step() {
									return step;
								},
							},
						});
						const { allowed } = preparePlacesSeatsPoolPoolsFind({
							places,
							pools,
							layout,
							label,
							stepState: {
								get brightHands() {
									return brightHands;
								},
								set brightHands(value) {
									brightHands = value;
								},
								get dimActors() {
									return dimActors;
								},
								set dimActors(value) {
									dimActors = value;
								},
								get deckLights() {
									return deckLights;
								},
								set deckLights(value) {
									deckLights = value;
								},
							},
						});
						assert.ok(
							pools.every((pool) => allowed.has(pool.key)),
							`${label}: a pool where no press is wanted`,
						);
						states++;
						const next = choose(match, step);
						if (!next) break;
						match.press(next);
					}
					assert.ok(
						states > 20,
						`${id} ${seats}: too few states walked (${states})`,
					);
					assert.ok(
						brightHands > 0 && dimActors > 0 && deckLights > 0,
						id +
							" " +
							seats +
							": bright " +
							brightHands +
							", dim " +
							dimActors +
							", deck " +
							deckLights +
							" - the walk misses a kind of light",
					);
				},
			);
		}

	it("lights nothing bright under a cover, and keeps the seat in turn dim", () => {
		const match = game({ id: "last-card", seats: 3 });
		match.press(
			match.engine
				.listLegalActions(match.table)
				.find((action) => action.type === "pause"),
		);
		const scene = tableSceneFor(
			match.table,
			match.engine.listLegalActions(match.table),
			match.events,
		);
		assert.deepEqual(scene.lights.seats, []);
		assert.equal(scene.lights.deck, false);
		const { pools } = lightsOf(match.table, scene);
		assert.ok(pools.every((pool) => !pool.bright));
	});
});

describe("The shape of the light", () => {
	it("lays every pool, a hand of one card, of six or of twenty and the deck, in the lantern's one flat shape", () => {
		const share = config.turnLight.poolHeightShare;
		for (const count of [1, 6, 20]) {
			const scene = calculateTableLayout(config, {
				game: "last-card",
				box: BOX,
				seatCount: 4,
				turn: 0,
				counts: [count, count, count, count],
			});
			const pools = tableLights(config, scene, {
				actor: 0,
				seats: [0, 1, 2, 3],
				deck: true,
			});
			assert.equal(pools.length, 5, `${count} cards`);
			const deck = scene.centre.deck;
			const { deckPadShare, deckWidenShare } = config.turnLight;
			const cardHeight = deck.width * config.cardHeightShare;
			const deckPool = pools.find((pool) => pool.key === "deck");
			assert.ok(
				Math.abs(
					deckPool.width -
						(cardHeight * (1 + deckPadShare) * deckWidenShare) / share,
				) < 1e-9,
				"the deck pool keeps its existing margin",
			);
			assert.ok(
				Math.abs(deckPool.y - (deck.y + cardHeight / 2)) < 1e-9,
				"the deck pool stays centred",
			);
			for (const pool of pools)
				assert.ok(
					Math.abs(pool.height - pool.width * share) < 1e-9,
					`${pool.key} at ${count} cards`,
				);
			// a pool covers its hand
			for (const seat of scene.seats) {
				const pool = pools.find((entry) => entry.key === `hand:${seat.index}`);
				assert.ok(
					pool.width >= seat.row.width && pool.height >= seat.row.height,
					`${seat.at} at ${count} cards`,
				);
			}
		}
	});
});

{
	const TALL = desktopLayoutTall,
		LOW = desktopLayoutLow,
		turnLayout = desktopLayoutTurnLayout,
		handCases = desktopLayoutHandCases;

	describe("The pool of light under the open hand", () => {
		it("lays the acting hand's pool in the table's one pool shape, centred on the hand and covering it", () => {
			let pools = 0;
			for (const {
				game: currentGame,
				seatCount,
				box,
				turn,
				count,
				label,
			} of handCases([TALL, LOW], (most) => [1, most])) {
				const layout = turnLayout({
					game: currentGame,
					seatCount,
					box,
					options: { turn, count },
				});
				const light = layout.turnLight,
					seat = layout.seats[turn];
				const share = 1 + config.turnLight.padShare;
				assert.ok(
					Math.abs(
						light.width -
							Math.max(
								seat.row.width * share,
								(seat.row.height * share) / config.turnLight.poolHeightShare,
							),
					) < 0.001,
					label,
				);
				assert.ok(
					Math.abs(
						light.height - light.width * config.turnLight.poolHeightShare,
					) < 0.001,
					label,
				);
				assert.ok(
					Math.abs(light.x - (seat.row.x + seat.row.width / 2)) < 0.001,
					label,
				);
				assert.ok(
					Math.abs(light.y - (seat.row.y + seat.row.height / 2)) < 0.001,
					label,
				);
				pools++;
			}
			// three games, 9 seats in turn over two, three and four seats, two boxes, two counts of cards
			assert.equal(pools, 3 * 9 * 2 * 2);
		});
	});
}
