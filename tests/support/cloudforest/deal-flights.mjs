// Supply the rectangles and animation seam that the deal gets from a browser.
export function dealFlights({
	hands = [],
	board = [],
	onFlight = () => {},
	onFace = () => {},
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
		table: { append() {}, getBoundingClientRect },
		findElement: (key, region) =>
			key === ".plate"
				? region
				: [".deck", ".deck .stack", ".centre"].includes(key)
					? deck
					: undefined,
		selectElements: (key) =>
			key === selector ? rows : key === ".flash-board > li" ? slots : [],
		readCardOf: (row) => row.face,
		calculateFlightDisplacement: () => ({ x: 0, y: 0 }),
		readToken: () => "",
		readPixels: () => rectangle.width,
		buildTableElement() {
			let clone;
			return {
				dataset: {},
				style: { setProperty() {} },
				setAttribute() {},
				remove() {},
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
