// The fullest table sets one card size and one reach for the screen.
import { ARRANGEMENT_UNFITTED } from "../../../../consts/game-vocabulary.mjs";
import { findFullestSeatCount } from "../../../../engine/table-seats.mjs";
import {
	buildBoard,
	calculateBoardSeats,
	calculateFittedFlashBoard,
	hasLargeBoard,
} from "./flash-board.mjs";
import { calculateHandRows } from "./hand-rows.mjs";
import { buildTableFurniture, PLATE_BAR_VARIANTS } from "./seat-furniture.mjs";
import { buildTableFrame } from "./table-frame.mjs";
import {
	findTableLayoutProblems,
	findTurnSizeProblems,
} from "./table-layout-problems.mjs";

// A desktop's wider reach for the top and foot hands is taken only where it gives every hand more room at the same card
// size; the choice is made once a screen, on its fullest table, so every game and every count of seats on it agree.
const plainHandConfigs = new WeakMap();

const handReaches = new WeakMap();

const standardWidths = new WeakMap();

// The largest card width, no larger than the first, at which the table passes every rule with its longest hands.
const calculateFittedSeatedTable = ({ config, frame, input, first }) => {
	// All hand games use the same card width. The plate with a bar and the plate without one
	// each constrain the choice, even on a table where only one of them is drawn.
	const smaller = config.cardSteps.map((width) =>
		Math.max(config.leastCardWidth, width * frame.share),
	);
	const widths = [first, ...new Set(smaller.filter((width) => width < first))];
	let best;
	for (const width of widths) {
		const candidates = PLATE_BAR_VARIANTS.map((hasPlateBar) => {
			const scene = buildTableFurniture({
				config,
				frame,
				input,
				cardWidth: width,
				options: {
					hasPlateBar,
				},
			});
			const problems = new Map();
			let overlap = 0;
			for (let turn = -1; turn < input.seatCount; turn++) {
				const counts = scene.seats.map((seat) =>
					seat.index === turn
						? config.seats.ring.longestInTurn
						: config.seats.ring.longestWaiting,
				);
				const judged = findTableLayoutProblems(
					config,
					calculateHandRows({
						config,
						scene,
						handState: { turn, counts },
						shouldReserveTilt: true,
					}),
				);
				for (const issue of [
					...judged.problems,
					...(turn >= 0 ? findTurnSizeProblems(config, scene, turn) : []),
				])
					problems.set(
						JSON.stringify([issue.kind, issue.objects]),
						issue.message,
					);
				overlap = Math.max(overlap, judged.overlap);
			}
			return { ...scene, problems: [...problems.values()], overlap };
		});
		const candidate = candidates[config.hasPlateBar ? 1 : 0];
		const failures = candidates.reduce(
			(sum, scene) => sum + scene.problems.length,
			0,
		);
		const overlap = candidates.reduce((sum, scene) => sum + scene.overlap, 0);
		if (!failures) return candidate;
		if (
			!best ||
			failures < best.failures ||
			(failures === best.failures && overlap < best.overlap)
		)
			best = { candidate, failures, overlap };
	}
	return best.candidate;
};

const findNarrowestLane = (scene) => {
	return Math.min(
		...scene.seats
			.filter((seat) => seat.lane)
			.map((seat) => seat.lane[1] - seat.lane[0]),
	);
};

export const buildPlainHandConfig = (config) => {
	if (config.hand.reachShare === 1) return config;
	if (!plainHandConfigs.has(config)) {
		plainHandConfigs.set(
			config,
			Object.freeze({
				...config,
				hand: Object.freeze({ ...config.hand, reachShare: 1 }),
			}),
		);
	}
	return plainHandConfigs.get(config);
};

const findStandardCardWidth = ({ config, frame, input, first }) => {
	let byScreen = standardWidths.get(config);
	if (!byScreen) {
		byScreen = new Map();
		standardWidths.set(config, byScreen);
	}
	const key = [
		input.box.width,
		input.box.height,
		frame.viewClass,
		frame.screenClass,
	].join();
	if (!byScreen.has(key)) {
		const counts = Object.values(config.seats.seatPlaces).map(
			(places) => places.length,
		);
		// the card size is the plain reach's: a desktop's wider reach for the hands gives them room, never larger cards
		const sizing = buildPlainHandConfig(config);
		byScreen.set(
			key,
			Math.min(
				...counts.map(
					(seatCount) =>
						calculateFittedSeatedTable({
							config: sizing,
							frame,
							input: { ...input, seatCount, counts: [], hands: undefined },
							first,
						}).cardWidth,
				),
			),
		);
	}
	return byScreen.get(key);
};

const calculateFittedSeatedPlan = ({ config, frame, input, first }) => {
	// One card size a screen: every count of seats lays its cards at the size the most demanding count allows, so a table of
	// two and a table of four show the same cards.
	const standard = findStandardCardWidth({ config, frame, input, first });
	return calculateFittedSeatedTable({ config, frame, input, first: standard });
};

export const resolveTableLayout = (config, input, reference) => {
	const frame = buildTableFrame(config, input);
	const { board, middle } = config;
	const resolveCardWidth = () => {
		if (middle === "board") {
			if (hasLargeBoard(board, input.boardPlaces)) {
				return board.large.cardWidth;
			}
			return board.cardWidth[frame.viewClass];
		}
		return config.hand.cardWidth[frame.viewClass];
	};
	const first = resolveCardWidth() * frame.share;
	// With unfitted seats the page positions the rows, so a collision cannot shrink their faces.
	if (config.arrangement === ARRANGEMENT_UNFITTED) {
		const scene =
			middle === "board"
				? calculateBoardSeats(
						config,
						buildBoard({ config, frame, input, cardWidth: first }),
						input,
					)
				: buildTableFurniture({ config, frame, input, cardWidth: first });
		return { ...scene, problems: [] };
	}
	// The centred board fits the bark and fixed scenery before any seat takes its place.
	if (middle === "board") {
		// The board keeps its size and height from the fullest plain table, even when fewer seats play.
		const plainFrame = buildTableFrame(reference, input);
		const width =
			reference.hand.cardWidth[plainFrame.viewClass] * plainFrame.share;
		const seated = calculateFittedSeatedPlan({
			config: reference,
			frame: plainFrame,
			input,
			first: width,
		});
		const fullest = findFullestSeatCount(reference.seats.seatPlaces);
		const full = {
			...input,
			seatCount: fullest,
		};
		const fullTable = calculateFittedSeatedPlan({
			config: reference,
			frame: plainFrame,
			input: full,
			first: width,
		});
		return calculateFittedFlashBoard({
			config,
			frame,
			input,
			first,
			seated,
			fullTable,
		});
	}
	return calculateFittedSeatedPlan({ config, frame, input, first });
};

export const selectHandConfig = (config, input) => {
	if (config.hand.reachShare === 1) return config;
	let byScreen = handReaches.get(config);
	if (!byScreen) {
		byScreen = new Map();
		handReaches.set(config, byScreen);
	}
	const key = [input.box.width, input.box.height, input.screenClass].join();
	if (!byScreen.has(key)) {
		const fullest = findFullestSeatCount(config.seats.seatPlaces);
		const full = { ...input, seatCount: fullest };
		const plain = buildPlainHandConfig(config);
		const wide = resolveTableLayout(config, full),
			narrow = resolveTableLayout(plain, full);
		// the cards keep their size: only the room for them grows
		const isWider =
			wide.cardWidth === narrow.cardWidth &&
			wide.problems.length <= narrow.problems.length &&
			findNarrowestLane(wide) > findNarrowestLane(narrow);
		byScreen.set(key, isWider ? config : plain);
	}
	return byScreen.get(key);
};
