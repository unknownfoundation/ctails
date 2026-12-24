// The displayed plate follows the scene until its handover lands.
import { table } from "../../../board-page.mjs";
import { tableSeats } from "../../../game-tables.mjs";
import { previousView } from "./table-painting.mjs";
import {
	writeSpokenWord,
	formatWord,
} from "../../../adapters/script-words.mjs";
import { readNameOf } from "./seats.mjs";
import { paintSeatMarker, readSeatId } from "../views/acting-seat.mjs";

export function paintActingSeat(tablePosition, current, gold) {
	const isOutlined = Boolean(gold);
	paintSeatMarker({ table, seats: tableSeats, current, isOutlined });
	if (
		isOutlined &&
		!tablePosition.question &&
		readSeatId(current) !== previousView?.turnSeat
	) {
		writeSpokenWord(formatWord("announce.turn", { name: readNameOf(current) }));
	}
}
