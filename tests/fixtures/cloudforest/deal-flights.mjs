// Supply the rectangles and animation seam that the deal gets from a browser.
export function dealFlights({
	hands = [],
	board = [],
	onFlight = () => undefined,
	onFace = () => undefined,
}) {
	const rectangle = {
		left: 0,
		top: 0,
		right: 100,
		bottom: 140,
		width: 100,
		height: 140,
	};
	const getBoundingClientRect = () => rectangle;
	const selector = ".hand > li";
	const face = (record) => ({
		getBoundingClientRect: () => ({ ...rectangle, ...record.box }),
		animate: (frames, timing) => {
			onFace(record, frames, timing);
			return { finished: Promise.resolve() };
		},
		cloneNode: () => ({ record, getBoundingClientRect }),
	});
	const rows = hands.map((record) => ({
		dataset: { card: record.id },
		face: face(record),
		parentElement: { getBoundingClientRect },
		closest: () => ({ getBoundingClientRect }),
	}));
	const slots = board.map((record) => ({
		dataset: { card: record.id },
		firstElementChild: face(record),
		getBoundingClientRect,
	}));
	const deck = { getBoundingClientRect, getClientRects: () => [rectangle] };
	return {
		FRONT_STACK: ".deck .stack",
		HAND_CARD_ITEM: selector,
		FLASH_PLACES: ".flash-board > li",
		DECK_STACK: ".deck",
		SEAT: ".seat",
		HAND_TOGGLE: ".hand-toggle",
		PLATE: ".plate",
		TABLE_CENTRE: ".centre",
		table: { append: () => undefined, getBoundingClientRect },
		findElement: (key, region) => {
			if (key === ".plate") {
				return region;
			}
			if ([".deck", ".deck .stack", ".centre"].includes(key)) {
				return deck;
			}
		},
		selectElements: (key) => {
			if (key === selector) {
				return rows;
			}
			if (key === ".flash-board > li") {
				return slots;
			}
			return [];
		},
		readCardOf: (row) => row.face,
		calculateFlightDisplacement: () => ({ x: 0, y: 0 }),
		readToken: () => "",
		readPixels: () => rectangle.width,
		buildTableElement() {
			let clone;
			return {
				dataset: {},
				style: { setProperty: () => undefined },
				setAttribute: () => undefined,
				remove: () => undefined,
				append: (node) => {
					clone = node;
				},
				animate(_, timing) {
					onFlight(clone.record, timing.delay);
					return { finished: Promise.resolve() };
				},
			};
		},
	};
}
