// The displayed plate follows the scene until its handover lands.

import { table } from "../../../adapters/board-page.mjs";
import { tableSeats } from "../../../adapters/game-tables.mjs";
import { writeSpokenWord } from "../../../adapters/script-words.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { readSeatId } from "../adapters/table-elements.mjs";
import { paintSeatMarker } from "../views/acting-seat.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import { findPlaySeat } from "./table-opening.mjs";
import { previousView } from "./table-painting.mjs";

export const applyActingSeat = (tablePosition, signals) => {
	const current = findPlaySeat(signals.inTurn);
	const isOutlined = Boolean(signals.gold);
	paintSeatMarker({ table, seats: tableSeats, current, isOutlined });
	if (
		isOutlined &&
		!tablePosition.question &&
		readSeatId(current) !== previousView?.turnSeat
	) {
		writeSpokenWord(
			formatWord("announce.turn", {
				name: buildBoardNames(tablePosition)[readSeatId(current)],
			}),
		);
	}
};
