// a pool of light rests on a box in the table's own pixels. It neither travels nor fades: where a turn passes, it goes out at
// the seat that has finished in the same moment it comes on at the next
import { readBoardViews } from "../adapters/board-script.mjs";
import { $, table, $$, pageDocument } from "../../../board-page.mjs";
import { tableLayout } from "./table-scenery.mjs";
import {
	paintActionLights,
	paintLanternMask,
	paintTurnLight,
	paintTurnLightState,
} from "../views/seat-lights.mjs";
import { readTableBox } from "../adapters/table-box.mjs";
import {
	isHandTable,
	readDeckLight,
	readHandLight,
	readLanternLight,
} from "../adapters/light-boxes.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import { mover } from "./seats.mjs";
import { tableScene } from "./table-painting.mjs";
import { readPageViewportClass, gameData } from "../../../game-tables.mjs";
import { playSeat, playing } from "./table-opening.mjs";

let lightSeatOrder;
// while a played card flies, the light stays as it stood when it was pressed; it moves on when the card has landed
let holdTurnLight;
export function freezeTurnLight() {
	holdTurnLight = true;
}
export function light() {
	const seat = mover(),
		box = readTableBox(table);
	if (!box.width || !isHandTable(table)) return;
	const surface = { table, $, pageDocument };
	paintLanternMask(surface, findLanternMask(box, readLanternLight(table, $)));
	if (holdTurnLight) return;
	const seatId = readSeatId(seat);
	const scene = tableScene?.lights ?? {
		actor: seatId,
		seats: [],
		deck: false,
	};
	const receiving = scene.actor && scene.actor !== seatId;
	const wanted = receiving
		? { actor: seatId, seats: [seatId], deck: false }
		: scene;
	const layout = readBoardViews().layout;
	const settings = layout.resolveLayoutSettings(
		gameData.layout,
		readPageViewportClass(),
		playing?.table.game,
	);
	const pool = paintTurnLightState(surface, !wanted.seats.includes(seatId));
	if (!tableLayout) {
		// a stacked table has no layout model, so each pool is shaped from the row of cards or the deck as the page lays them
		const spot = (row) => layout.handSpotlight(settings.turnLight, row);
		const rowOf = (id) => {
			const hand = readHandLight(playSeat(id), $, $$);
			return hand ? findCardRow(hand, box) : null;
		};
		const pools = wanted.seats
			.filter((id) => id !== seatId)
			.flatMap((id) => {
				const row = rowOf(id);
				return row ? [{ key: "hand:" + id, bright: true, ...spot(row) }] : [];
			});
		const stack = wanted.deck ? readDeckLight(table, $) : null;
		if (stack)
			pools.push({
				key: "deck",
				bright: true,
				...layout.deckSpotlight(settings, {
					x: stack.left - box.left,
					y: stack.top - box.top,
					width: stack.width,
				}),
			});
		paintActionLights(surface, pools);
		const own = rowOf(seatId);
		if (own) paintTurnLight(surface, pool, spot(own));
		return;
	}
	const index = (id) => lightSeatOrder.indexOf(id);
	const pools = layout.tableLights(settings, tableLayout, {
		actor: index(seatId),
		seats: wanted.seats.map(index).filter((at) => at >= 0),
		deck: wanted.deck,
	});
	const own = "hand:" + index(seatId);
	const target = pools.find((row) => row.key === own) ?? tableLayout.turnLight;
	paintActionLights(
		surface,
		pools.filter((row) => row.key !== own),
	);
	if (target) paintTurnLight(surface, pool, target);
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

function findLanternMask(bounds, light) {
	return {
		x: light.left + light.width / 2 - bounds.left,
		y: light.top + light.height / 2 - bounds.top,
		width: light.width,
		height: light.height,
	};
}

// The row of cards at rest, as the table's layout plans it. The hand's own box also keeps room for a lifted card and for the
// cards' shadow, which no light follows; a card tilts about its middle, so the row stands around the middle of the cards' boxes.
function findCardRow({ cards, box, cardHeight }, bounds) {
	const { left, top, width, height: handHeight } = box;
	if (!cards.length)
		return {
			x: left - bounds.left,
			y: top - bounds.top,
			width,
			height: handHeight,
		};
	const middle =
		(Math.min(...cards.map((card) => card.top)) +
			Math.max(...cards.map((card) => card.bottom))) /
		2;
	return {
		x: left - bounds.left,
		y: middle - cardHeight / 2 - bounds.top,
		width,
		height: cardHeight,
	};
}
