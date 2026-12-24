// The elapsed clock paints both readings through the table's normal queries.
import { startBoardPage } from "../../../../src/cloudforest/adapters/board-page.mjs";
import { applyTableClock } from "../../../../src/cloudforest/features/table/managers/clock-display.mjs";

export const buildTableClockFixture = () => {
	const title = { textContent: "" };
	const pause = { textContent: "" };
	const readings = {
		".title .game-elapsed": title,
		".pause-clock .game-elapsed": pause,
	};
	const elements = {
		main: {},
		table: { querySelector: (selector) => readings[selector] },
	};
	const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
	try {
		globalThis.document = { getElementById: (id) => elements[id] };
		startBoardPage({ params: { seats: "seats" } });
	} finally {
		if (previous) Object.defineProperty(globalThis, "document", previous);
		else Reflect.deleteProperty(globalThis, "document");
	}
	return { paint: applyTableClock, title, pause };
};
