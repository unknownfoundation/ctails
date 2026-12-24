// The displayed plate follows the scene until its handover lands.
import { table } from "../../../board-page.mjs";
import { seats } from "../../../game-tables.mjs";
import { previousView } from "./table-painting.mjs";
import { tell, word } from "../../../adapters/script-words.mjs";
import { nameOf } from "./seats.mjs";
import { paintSeatMarker, readSeatId } from "../views/acting-seat.mjs";

export function paintActingSeat(t, current, gold) {
	const isOutlined = Boolean(gold);
	paintSeatMarker(table, seats, current, isOutlined);
	if (
		isOutlined &&
		!t.question &&
		readSeatId(current) !== previousView?.turnSeat
	) {
		tell(word("announce.turn", { name: nameOf(current) }));
	}
}
