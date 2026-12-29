import { buildPreparedTableKey } from "../../../adapters/address.mjs";
import { readPackedJson } from "../../../../shared/adapters/packed-json.mjs";
import {
	address,
	findElement,
	main,
	parameterNames,
	table,
} from "../../../adapters/board-page.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { loadDecks, loadPart } from "../../../adapters/parts.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import {
	COVER_BACK,
	COVER_SLEPT,
	CRITTER_HEDGEHOG,
	CRITTER_MUSHROOM,
	CRITTER_OWL,
} from "../../../consts/game-vocabulary.mjs";
import { REVIEW_PART_PREFIX } from "../../../consts/resource-addresses.mjs";
import { paintTableSeatCount } from "../../../shared/page-screen.mjs";
import { readTableCritter } from "../adapters/critter-controls.mjs";
import { readPlayClock } from "../adapters/table-source.mjs";
import { startCritterPress } from "./critter-motion.mjs";

import { TABLE_SEED_RANGE } from "../engine/deck/random-draws.mjs";
const reviewSeedPattern = /^\d+$/;
export const readOpeningSeed = (buildDealSeed) => {
	const reviewSeed = address.get(parameterNames.seed);
	const seed = Number(reviewSeed);
	return reviewSeedPattern.test(reviewSeed ?? "") &&
		Number.isInteger(seed) &&
		seed >= 0 &&
		seed < TABLE_SEED_RANGE
		? seed
		: buildDealSeed();
};
export const MissingPreparedTable = class extends RangeError {
	constructor(query) {
		super(`No prepared table for “${query}”.`);
	}
};

export const findPreparedTable = (group, query, names) => {
	const entry = group.positions[buildPreparedTableKey(query, names)];
	if (!entry) throw new MissingPreparedTable(query);
	return structuredClone(
		Object.fromEntries(
			Object.entries(entry).map(([field, index]) => [
				field,
				group.fields[field][index],
			]),
		),
	);
};

export const startPlayReview = async ({
	gameId,
	applyTableResources,
	loadBoardViews,
	buildPlayingSession,
	startPlayClock,
	applyPlayingPosition,
	applyBackCover,
	applyDraft,
	startShufflePreview,
	showReviewNotice,
}) => {
	if (address.has(parameterNames.finish) !== address.has(parameterNames.places))
		throw new MissingPreparedTable(address);
	const data = await loadPart(REVIEW_PART_PREFIX + gameId);
	const group = typeof data === "string" ? await readPackedJson(data) : data;
	const tablePosition = findPreparedTable(group, address, parameterNames);
	await Promise.all([
		applyTableResources(tablePosition.game),
		loadDecks(tablePosition.areas),
		loadBoardViews(),
	]);
	const keeper = {
		loadPlayCheckpoint: () => ({ table: tablePosition, events: [] }),
		saveCheckpointTransition: (_expectedPosition, applyMove) => applyMove(),
		saveOpeningCheckpoint: ({ start }) => start(),
		clearTableCheckpoint: () => undefined,
	};
	// Showing the question also reads the clock. Only the first accepted move can release it.
	let firstMoveAt;
	const initialTime = tablePosition.runningSince ?? 0;
	const session = buildPlayingSession(tablePosition.game, tablePosition.areas, {
		keeper,
		now: () =>
			firstMoveAt === undefined
				? initialTime
				: initialTime + readPlayClock() - firstMoveAt,
		paint(current, events, action) {
			if (action && firstMoveAt === undefined) {
				firstMoveAt = readPlayClock();
				startPlayClock();
			}
			return applyPlayingPosition(current, events, action);
		},
	});
	const pause = address.get(parameterNames.pause);
	if (pause === "tab-returned") applyBackCover(COVER_BACK);
	if (pause === "device-slept") applyBackCover(COVER_SLEPT);
	applyDraft(tablePosition);
	paintTableSeatCount(main, table, tablePosition.seats.length);
	await session.applyPlayCheckpoint();
	if (address.get(parameterNames.state) === "deck-shuffled")
		startShufflePreview(
			Number(address.get(parameterNames["shuffle-time"]) ?? 0),
		);
	if (!tablePosition.report) {
		const critter = address.get(parameterNames.animal);
		if ([CRITTER_OWL, CRITTER_HEDGEHOG, CRITTER_MUSHROOM].includes(critter))
			schedulePageTask(
				() => startCritterPress(readTableCritter(table, findElement, critter)),
				readMilliseconds("--hold-short"),
			);
	}
	showReviewNotice();
	return true;
};
