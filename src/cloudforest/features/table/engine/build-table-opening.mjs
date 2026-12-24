// Validate the setup and deal the initial position from the supplied seed.

import { compareText } from "../../../../shared/compare-text.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { EVENT_STARTED } from "../../../consts/game-vocabulary.mjs";
import { formatSeatName } from "../../../engine/format-seat-name.mjs";
import { findDefaultOfferCount } from "../../../engine/offer.mjs";
import {
	buildPositionRandom,
	drawStartingSeat,
	TABLE_SEED_RANGE,
} from "./deck/random-draws.mjs";
import { isUniqueList } from "./is-unique-list.mjs";
import { isWholeNumber } from "./is-whole-number.mjs";
import { buildSeatAnswerCounts } from "./questions/answer-counts.mjs";
import { listAnsweredIds } from "./questions/choice-sampling.mjs";
import { applyCycleOpening } from "./table-cycle.mjs";
import { buildInitialTime, calculateAnswerSeconds } from "./table-time.mjs";

const buildOpeningTable = (
	draft,
	{ seats, playerNames, offer, services, decks, seed, tableId, now },
	{
		areaOrder,
		version,
		fingerprint,
		ruleFingerprint,
		game,
		buildConfiguredRules,
		usesPlaces,
		rule,
		shared,
	},
) => {
	const areas = areaOrder.filter((id) => offer.areas.includes(id));
	const tablePosition = {
		v: version,
		fingerprint,
		ruleFingerprint,
		game: game.id,
		tableId,
		revision: 0,
		seats: structuredClone(seats),
		areas,
		playerNames,
		rules: buildConfiguredRules(services),
		answerMs: draft.answerSeconds * MILLISECONDS_PER_SECOND,
		way: draft.way,
		seed,
		draws: 0,
		...(!usesPlaces && { stock: [] }),
		zones: {},
		results: [],
		question: null,
		answerCounts: buildSeatAnswerCounts(seats, []),
		completedTurns: 0,
		starter: seats[0].id,
		turnSeat: seats[0].id,
		phase: null,
		endReason: null,
		report: null,
		signalSeconds: [...shared.timer.signals],
		...buildInitialTime(now, seats),
	};
	if (usesPlaces) tablePosition.earlierMisses = [];
	if (rule.heights) tablePosition.height = draft.height;
	if (rule.deckChoices) tablePosition.rules.game.deckCount = decks;
	const events = [
		{
			type: EVENT_STARTED,
			tableId,
			restartedAreas: offer.restart ? [...areas] : [],
		},
	];
	return { tablePosition, areas, events };
};

const readSeatedDraft = (draft, areaOrder, { isValidSeats, nameLimit }) => {
	if (
		draft.seats.some((seat) => !seat || typeof seat !== "object") ||
		(draft.areas !== undefined &&
			(!isUniqueList(draft.areas) ||
				draft.areas.some((id) => !areaOrder.includes(id))))
	)
		return null;
	const seats = draft.seats.map(({ id, slots, animals }) => ({
		id,
		slots,
		animals,
	}));
	if (!isValidSeats(seats)) return null;
	const playerNames = Object.fromEntries(
		seats.flatMap(({ id, slots }) => {
			const name = draft.players?.[slots[0]]?.name;
			return typeof name === "string" && name.trim()
				? [[id, formatSeatName(name, nameLimit)]]
				: [];
		}),
	);
	return { seats, playerNames };
};

const buildOpeningPositionFactory = ({
	game,
	rule,
	shared,
	areaOrder,
	isValidSeats,
	seeded,
	fingerprint,
	ruleFingerprint,
	version,
	buildConfiguredRules,
	usesPlaces,
	buildPlayContext,
	resolveTableOffer,
	isValidSetup,
	isOpeningRequestValid,
}) => {
	const buildOpeningPosition = (
		draft,
		{ seed, tableId, now, histories = {} },
	) => {
		const rejected = { table: null, events: [] };
		if (!isOpeningRequestValid(draft, { seed, tableId })) return rejected;
		const setup = readSeatedDraft(draft, areaOrder, {
			isValidSeats,
			nameLimit: shared.seatNames.maximumCharacters,
		});
		if (!setup) return rejected;
		const { seats, playerNames } = setup;
		const offer = resolveTableOffer({
			areas: draft.areas,
			seats: seats.length,
			histories,
		});
		const services = draft.services ?? findDefaultOfferCount(rule, offer);
		if (!isValidSetup({ height: draft.height, offer, services }))
			return rejected;
		const decks = draft.decks ?? rule.deckCount;
		if (rule.deckChoices && !rule.deckChoices.includes(decks)) return rejected;
		const { tablePosition, areas, events } = buildOpeningTable(
			draft,
			{ seats, playerNames, offer, services, decks, seed, tableId, now },
			{
				areaOrder,
				version,
				fingerprint,
				ruleFingerprint,
				game,
				buildConfiguredRules,
				usesPlaces,
				rule,
				shared,
			},
		);
		const random = buildPositionRandom(tablePosition, seeded);
		tablePosition.starter = tablePosition.turnSeat = drawStartingSeat(
			seats,
			random,
		);
		const answered = listAnsweredIds(offer.pool, areas, histories);
		const prepared = game.prepare({
			questions: offer.pool,
			areas,
			seats: seats.length,
			rule: rule.listKits ? tablePosition.rules.game : rule,
			deck: shared.deck,
			random,
			answered,
		});
		tablePosition.previouslyAnswered = [...answered].sort(compareText);
		if (usesPlaces)
			applyCycleOpening({
				tablePosition,
				rule: game,
				play: buildPlayContext(tablePosition, events),
				prepared,
			});
		else {
			tablePosition.pool = [...prepared.ordered].sort(compareText);
			game.deal(
				tablePosition,
				buildPlayContext(tablePosition, events),
				prepared,
			);
		}
		return { table: tablePosition, events };
	};
	return buildOpeningPosition;
};

export const buildTableOpening = ({
	game,
	rule,
	shared,
	areaOrder,
	records,
	isValidSeats,
	seeded,
	fingerprint,
	ruleFingerprint,
	version,
	buildConfiguredRules,
	usesPlaces,
	buildPlayContext,
	resolveOffer,
}) => {
	const resolveTableOffer = ({ areas, seats, histories }) => {
		return resolveOffer({
			rule,
			cards: [...records.values()],
			areas,
			seats,
			histories,
		});
	};

	const isValidSetup = ({ height, offer, services }) => {
		return (
			!offer.reasons.length &&
			(!rule.heights || offer.counts.includes(height)) &&
			(!rule.listKits || offer.counts.includes(services))
		);
	};

	const isOpeningRequestValid = (draft, { seed, tableId }) => {
		if (
			draft.game !== game.id ||
			!Array.isArray(draft.seats) ||
			!draft.seats.length ||
			!rule.ways.includes(draft.way) ||
			!shared.timer.choices.includes(draft.answerSeconds) ||
			!isWholeNumber(seed) ||
			seed >= TABLE_SEED_RANGE ||
			!tableId
		)
			return false;
		return true;
	};

	const buildOpeningPosition = buildOpeningPositionFactory({
		game,
		rule,
		shared,
		areaOrder,
		isValidSeats,
		seeded,
		fingerprint,
		ruleFingerprint,
		version,
		buildConfiguredRules,
		usesPlaces,
		buildPlayContext,
		resolveTableOffer,
		isValidSetup,
		isOpeningRequestValid,
	});

	return { buildOpeningPosition };
};

export const buildRestoredTableSettings = (saved) => {
	return {
		game: saved.game,
		seats: saved.seats,
		areas: saved.areas,
		height: saved.height,
		...(saved.collect && { services: saved.rules.game.fixedListEntries }),
		way: saved.way,
		answerSeconds: calculateAnswerSeconds(saved.answerMs),
		...(saved.rules.game.deckChoices && {
			decks: saved.rules.game.deckCount,
		}),
	};
};
