// a pool of light rests on a box in the table's own pixels. It neither travels nor fades: where a turn passes, it goes out at
// the seat that has finished in the same moment it comes on at the next
import { $, table, $$, pageDocument } from "../../../board-page.mjs";
import { inPixels, tableLayout } from "./table-scenery.mjs";
import {
	HAND_CARD_ITEM,
	RETIRED_HAND_CARDS,
	CARD,
	TURN_LIGHT,
	HAND,
	FRONT_STACK,
} from "../../../consts/table-markup.mjs";
import { mover } from "./seats.mjs";
import { tableScene } from "./table-painting.mjs";
import { gameData } from "../../../game-tables.mjs";
import { playSeat } from "./table-opening.mjs";

let lightSeatOrder;
// while a played card flies, the light stays as it stood when it was pressed; it moves on when the card has landed
let holdTurnLight;
export function freezeTurnLight() {
	holdTurnLight = true;
}
export function light() {
	const seat = mover(),
		box = table.getBoundingClientRect();
	if (!box.width || !table.hasAttribute("data-hand-table")) return;
	shadeLantern(box, $(".glow", table).getBoundingClientRect());
	if (holdTurnLight) return;
	const scene = tableScene?.lights ?? {
		actor: seat.dataset.p,
		seats: [],
		deck: false,
	};
	const receiving = scene.actor && scene.actor !== seat.dataset.p;
	const wanted = receiving
		? { actor: seat.dataset.p, seats: [seat.dataset.p], deck: false }
		: scene;
	const pool = $(TURN_LIGHT, table);
	pool.toggleAttribute("data-dim", !wanted.seats.includes(seat.dataset.p));
	if (!tableLayout) {
		// a stacked table has no layout model, so each pool is shaped from the row of cards or the deck as the page lays them
		const spot = (row) =>
			window.CTales.forestBoards.layout.handSpotlight(
				gameData.layout.turnLight,
				row,
			);
		const rowOf = (id) => {
			const hand = $(HAND, playSeat(id));
			return hand && !hand.hidden ? findCardRow(hand, box) : null;
		};
		const pools = wanted.seats
			.filter((id) => id !== seat.dataset.p)
			.flatMap((id) => {
				const row = rowOf(id);
				return row ? [{ key: "hand:" + id, bright: true, ...spot(row) }] : [];
			});
		const stack = wanted.deck
			? $(FRONT_STACK, table)?.getBoundingClientRect()
			: null;
		if (stack)
			pools.push({
				key: "deck",
				bright: true,
				...window.CTales.forestBoards.layout.deckSpotlight(gameData.layout, {
					x: stack.left - box.left,
					y: stack.top - box.top,
					width: stack.width,
				}),
			});
		paintActionLights(pools);
		const own = rowOf(seat.dataset.p);
		if (own) applyLight(pool, spot(own));
		return;
	}
	const index = (id) => lightSeatOrder.indexOf(id);
	const pools = window.CTales.forestBoards.layout.tableLights(
		gameData.layout,
		tableLayout,
		{
			actor: index(seat.dataset.p),
			seats: wanted.seats.map(index).filter((at) => at >= 0),
			deck: wanted.deck,
		},
	);
	const own = "hand:" + index(seat.dataset.p);
	const target = pools.find((row) => row.key === own) ?? tableLayout.turnLight;
	paintActionLights(pools.filter((row) => row.key !== own));
	if (target) applyLight(pool, target);
}
export function orderSeatLights(active) {
	lightSeatOrder = active;
}
export function releaseTurnLight() {
	holdTurnLight = false;
}

export function initializeSeatLights() {
	lightSeatOrder = [];
	holdTurnLight = false;
}

function shapeLight(ellipse, { x, y, width, height }) {
	for (const [name, value] of Object.entries({
		cx: x,
		cy: y,
		rx: width / 2,
		ry: height / 2,
	}))
		ellipse.setAttribute(name, value);
}

function shadeLantern(bounds, light) {
	shapeLight($(".shade-lantern", table), {
		x: light.left + light.width / 2 - bounds.left,
		y: light.top + light.height / 2 - bounds.top,
		width: light.width,
		height: light.height,
	});
}

function applyLight(pool, target) {
	shapeLight($(".shade-hand", table), target);
	pool.style.setProperty("--lx", inPixels(target.x));
	pool.style.setProperty("--ly", inPixels(target.y));
	pool.style.setProperty("--turn-light-w", inPixels(target.width));
	pool.style.setProperty("--turn-light-h", inPixels(target.height));
}

// The row of cards at rest, as the table's layout plans it. The hand's own box also keeps room for a lifted card and for the
// cards' shadow, which no light follows; a card tilts about its middle, so the row stands around the middle of the cards' boxes.
function findCardRow(hand, bounds) {
	const cards = $$(HAND_CARD_ITEM, hand)
		.filter((li) => !li.matches(RETIRED_HAND_CARDS))
		.map((li) => li.getBoundingClientRect());
	const { left, top, width, height: handHeight } = hand.getBoundingClientRect();
	if (!cards.length)
		return {
			x: left - bounds.left,
			y: top - bounds.top,
			width,
			height: handHeight,
		};
	const height = $(CARD, hand).offsetHeight;
	const middle =
		(Math.min(...cards.map((card) => card.top)) +
			Math.max(...cards.map((card) => card.bottom))) /
		2;
	return {
		x: left - bounds.left,
		y: middle - height / 2 - bounds.top,
		width,
		height,
	};
}

// each pool besides the turn's lies where a press is wanted: it comes on at a new place and is removed from a place left
function paintActionLights(pools) {
	const layer = $(".action-lights", table),
		holes = $(".shade-actions", table);
	if (!layer || !holes) return;
	const kept = new Set(pools.map((row) => row.key));
	for (const old of [...layer.children])
		if (!kept.has(old.dataset.key)) old.remove();
	for (const old of [...holes.children])
		if (!kept.has(old.dataset.key)) old.remove();
	for (const row of pools) {
		let glow = [...layer.children].find((node) => node.dataset.key === row.key);
		let hole = [...holes.children].find((node) => node.dataset.key === row.key);
		if (!glow) {
			glow = pageDocument.createElement("div");
			glow.className = "action-light";
			glow.dataset.key = row.key;
			layer.append(glow);
		}
		if (!hole) {
			hole = pageDocument.createElementNS(
				"http://www.w3.org/2000/svg",
				"ellipse",
			);
			hole.setAttribute("class", "shade-action");
			hole.setAttribute("fill", "black");
			hole.dataset.key = row.key;
			holes.append(hole);
		}
		shapeLight(hole, row);
		glow.style.setProperty("--lx", inPixels(row.x));
		glow.style.setProperty("--ly", inPixels(row.y));
		glow.style.setProperty("--turn-light-w", inPixels(row.width));
		glow.style.setProperty("--turn-light-h", inPixels(row.height));
	}
}
