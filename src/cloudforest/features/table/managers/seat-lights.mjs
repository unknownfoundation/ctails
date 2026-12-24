// a pool of light rests on a box in the table's own pixels. It neither travels nor fades: where a turn passes, it goes out at
// the seat that has finished in the same moment it comes on at the next
import { readBoardViews } from "../adapters/board-script.mjs";
import {
	findElement,
	table,
	selectElements,
	pageDocument,
} from "../../../board-page.mjs";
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
import { readTableTurnSeat } from "./seats.mjs";
import { tableScene } from "./table-painting.mjs";
import { readScreenClass, gameData } from "../../../game-tables.mjs";
import { findPlaySeat, playing } from "./table-opening.mjs";

let lightSeatOrder;
// while a played card flies, the light stays as it stood when it was pressed; it moves on when the card has landed
let isTurnLightHeld;
export function applyTurnLightHold() {
	isTurnLightHeld = true;
}
export function applySeatLights() {
	const seat = readTableTurnSeat(),
		box = readTableBox(table);
	if (!(box.width && isHandTable(table))) return;
	const surface = { table, findElement, pageDocument };
	paintLanternMask(
		surface,
		buildLanternMask(box, readLanternLight(table, findElement)),
	);
	if (isTurnLightHeld) return;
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
		readScreenClass(),
		playing?.table.game,
	);
	const pool = paintTurnLightState(surface, !wanted.seats.includes(seatId));
	if (!tableLayout) {
		// a stacked table has no layout model, so each pool is shaped from the row of cards or the deck as the page lays them
		const calculateSpotlight = (row) =>
			layout.handSpotlight(settings.turnLight, row);
		const findLightRow = (id) => {
			const hand = readHandLight(findPlaySeat(id), findElement, selectElements);
			return hand ? findCardRow(hand, box) : null;
		};
		const pools = wanted.seats
			.filter((id) => id !== seatId)
			.flatMap((id) => {
				const row = findLightRow(id);
				return row
					? [{ key: `hand:${id}`, bright: true, ...calculateSpotlight(row) }]
					: [];
			});
		const stack = wanted.deck ? readDeckLight(table, findElement) : null;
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
		const own = findLightRow(seatId);
		if (own) paintTurnLight(surface, pool, calculateSpotlight(own));
		return;
	}
	const findLightSeatIndex = (id) => lightSeatOrder.indexOf(id);
	const pools = layout.tableLights(settings, tableLayout, {
		actor: findLightSeatIndex(seatId),
		seats: wanted.seats.map(findLightSeatIndex).filter((at) => at >= 0),
		deck: wanted.deck,
	});
	const own = `hand:${findLightSeatIndex(seatId)}`;
	const target = pools.find((row) => row.key === own) ?? tableLayout.turnLight;
	paintActionLights(
		surface,
		pools.filter((row) => row.key !== own),
	);
	if (target) paintTurnLight(surface, pool, target);
}
export function applySeatLightOrder(active) {
	lightSeatOrder = active;
}
export function clearTurnLightHold() {
	isTurnLightHeld = false;
}

export function startSeatLights() {
	lightSeatOrder = [];
	isTurnLightHeld = false;
}

function buildLanternMask(bounds, light) {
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
