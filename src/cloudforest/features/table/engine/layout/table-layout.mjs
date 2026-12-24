// Lay out the fixed furniture first. Dealing, taking a card and passing the turn only change the rows.
import { resolveLayoutSettings } from "../../../../engine/layout-settings.mjs";
import { calculateHandRow, calculateHandRows } from "./hand-rows.mjs";
import {
	buildPlainHandConfig,
	resolveTableLayout,
	selectHandConfig,
} from "./table-fit.mjs";
import { MIDDLE } from "./table-geometry.mjs";
import { calculateMiddleSpread } from "./table-heap.mjs";
import { findLayoutProblems } from "./table-judge.mjs";
import { calculateHandSpotlight } from "./table-lights.mjs";

const currentTables = new WeakMap();

export function calculateTableLayout(layoutConfig, input) {
	const { game, box, seatCount, boardPlaces, screenClass } = input;
	const tableSettings = resolveLayoutSettings(layoutConfig, screenClass);
	const settings = resolveLayoutSettings(layoutConfig, screenClass, game);
	const reference = selectHandConfig(tableSettings, input);
	const config =
		reference === tableSettings ? settings : buildPlainHandConfig(settings);
	const key = [
		game,
		box.width,
		box.height,
		seatCount,
		boardPlaces,
		screenClass,
	].join();
	let current = currentTables.get(config);
	if (current?.key !== key) {
		current = { key, table: resolveTableLayout(config, input, reference) };
		currentTables.set(config, current);
	}
	const scene = calculateHandRows({
		config,
		table: current.table,
		handState: input,
	});
	const centre = calculateMiddleSpread(config, scene, input.plateHeights ?? []);
	const moved = { ...scene, centre };
	if (
		centre !== scene.centre &&
		!findLayoutProblems(config, moved).some(
			(problem) => problem.startsWith(MIDDLE) || problem.startsWith("arrow"),
		)
	) {
		scene.centre = centre;
	}
	// The light follows the seat in turn even with an empty hand: it lies where that hand's first card would lie, so it never
	// stays behind on the seat that played last.
	const turn = scene.seats.find((seat) => seat.isTurn && seat.lane);
	const turnRow =
		turn &&
		(turn.count
			? turn.row
			: calculateHandRow({
					config,
					scene,
					seat: turn,
					count: 1,
					isTurn: true,
				}));
	return {
		...scene,
		problems: [
			...new Set([...scene.problems, ...findLayoutProblems(config, scene)]),
		],
		turnLight: turnRow
			? calculateHandSpotlight(config.turnLight, turnRow)
			: null,
	};
}
