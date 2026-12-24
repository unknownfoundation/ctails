// Supply the rectangles and animation seam that the deal gets from a browser.
import { startBoardPage } from "../../../src/cloudforest/adapters/board-page.mjs";
import { bindSoundCues } from "../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	bindTableMotion,
	startTableMotionState,
} from "../../../src/cloudforest/features/table/managers/table-motion.mjs";
import { builtDocument } from "../shared/built-document.mjs";

export const dealFlights = ({
	hands = [],
	board = [],
	onFlight = () => undefined,
	onFace = () => undefined,
	testContext,
	tokens = {},
	onToken = () => undefined,
	motion = {},
}) => {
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
	const page = { documentElement: {}, defaultView: globalThis };
	const face = (record) => ({
		ownerDocument: page,
		closest: () => null,
		getBoundingClientRect: () => ({ ...rectangle, ...record.box }),
		animate: (frames, timing) => {
			onFace(record, frames, timing);
			return { finished: Promise.resolve() };
		},
		cloneNode: () => ({ record, getBoundingClientRect }),
	});
	const rows = hands.map((record) => {
		const cardFace = face(record);
		const seat = {
			hidden: false,
			querySelector: () => ({ getBoundingClientRect }),
		};
		return {
			dataset: { card: record.id },
			face: cardFace,
			querySelector: () => cardFace,
			parentElement: { getBoundingClientRect },
			closest: () => seat,
		};
	});
	const slots = board.map((record) => ({
		dataset: { card: record.id },
		firstElementChild: face(record),
		getBoundingClientRect,
	}));
	const deck = { getBoundingClientRect, getClientRects: () => [rectangle] };
	const table = {
		append: () => undefined,
		getBoundingClientRect,
		querySelector: (key) =>
			[".deck", ".deck .stack", ".centre"].includes(key) ? deck : null,
		querySelectorAll: (key) => {
			if (key === selector) return rows;
			return key === ".flash-board > li" ? slots : [];
		},
		setAttribute: () => undefined,
		removeAttribute: () => undefined,
	};
	page.getElementById = () => table;
	const sound = builtDocument(
		'<button class="fam-sound">Sound</button>',
	).querySelector(".fam-sound");
	page.querySelector = (query) => (query === ".fam-sound" ? sound : null);
	page.querySelectorAll = () => [];
	page.addEventListener = () => undefined;
	page.createElement = () => {
		let clone;
		return {
			ownerDocument: page,
			dataset: {},
			style: { setProperty: () => undefined },
			setAttribute: () => undefined,
			remove: () => undefined,
			append: (node) => {
				clone = node;
			},
			getBoundingClientRect,
			animate(frames, timing) {
				if (frames.length) onFlight(clone.record, timing.delay);
				return { finished: Promise.resolve() };
			},
		};
	};
	if (testContext) {
		for (const name of ["document", "window", "getComputedStyle"])
			testContext.after(() => Reflect.deleteProperty(globalThis, name));
		globalThis.document = page;
		globalThis.window = Object.assign(new EventTarget(), {
			CTales: { forestSound: { isOn: () => false } },
		});
		globalThis.getComputedStyle = () => ({
			getPropertyValue(token) {
				onToken(token);
				return (
					tokens[token] ??
					{
						"--motion-preference": "full",
						"--table-hand-width": "100px",
						"--dur-deal-step": "100ms",
						"--deal-tilt": "0deg",
						"--easing-out": "ease-out",
					}[token] ??
					"0"
				);
			},
		});
		startBoardPage({ params: {} });
		bindSoundCues();
		bindTableMotion({ readReducedMotion: () => false, ...motion });
		startTableMotionState();
	}
	return { page, table };
};
