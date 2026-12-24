// Validate the setup and deal the initial position from the supplied seed.
import { compareText } from "../../../../shared/compare-text.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import {
	COLLECT_NO_LIST,
	findDefaultOfferCount,
	formatSeatName,
	resolveSelectedOffer,
} from "../../../engine/offer.mjs";
import { buildPositionRandom, drawStartingSeat } from "./deck/random-draws.mjs";
import { listAnsweredIds } from "./questions/choice-sampling.mjs";
import { buildSeatAnswerCounts } from "./questions/answer-counts.mjs";
import { buildInitialTime } from "./table-time.mjs";
import { applyCycleOpening } from "./table-cycle.mjs";

export function buildTableOpening({
	game,
	rule,
	shared,
	areaOrder,
	records,
	isValidSeat,
	seeded,
	fingerprint,
	ruleFingerprint,
	version,
	buildConfiguredRules,
	usesPlaces,
	buildPlayContext,
	acceptCandidate,
	isUniqueList,
	isWholeNumber,
	seedRange,
	answerSecondsOf,
}) {
	let recentCandidate;
	function resolveTableOffer({ areas, seats, histories, candidate }) {
		const key =
			candidate && !Object.keys(histories).length
				? JSON.stringify([areas, seats])
				: null;
		if (key !== null && recentCandidate?.key === key)
			return recentCandidate.offer;
		const offer = resolveSelectedOffer({
			rule,
			cards: [...records.values()],
			areas,
			seats,
			histories,
		});
		if (key !== null) recentCandidate = { key, offer };
		return offer;
	}

	function isValidSetup({ height, offer, services, replaying = false }) {
		return (
			!offer.reasons.some(
				({ code }) => !replaying || code !== COLLECT_NO_LIST,
			) &&
			(!rule.heights || offer.counts.includes(height)) &&
			(!rule.listKits ||
				(replaying
					? offer.menu.includes(services)
					: offer.counts.includes(services)))
		);
	}

	function isOpeningRequestValid(draft, { seed, tableId, now }) {
		if (
			draft.game !== game.id ||
			!Array.isArray(draft.seats) ||
			!draft.seats.length ||
			!rule.ways.includes(draft.way) ||
			!shared.timer.choices.includes(draft.answerSeconds) ||
			!isWholeNumber(seed) ||
			seed >= seedRange ||
			!tableId ||
			!Number.isFinite(now)
		)
			return false;
		return true;
	}

	const buildOpeningPosition = buildOpeningPositionFactory({
		game,
		rule,
		shared,
		areaOrder,
		isValidSeat,
		seeded,
		fingerprint,
		ruleFingerprint,
		version,
		buildConfiguredRules,
		usesPlaces,
		buildPlayContext,
		acceptCandidate,
		isUniqueList,
		resolveTableOffer,
		isValidSetup,
		isOpeningRequestValid,
	});
	function buildOpeningReplay(saved) {
		const histories = Object.fromEntries(
			saved.areas.map((area) => [
				area,
				saved.previouslyAnswered.filter((id) => records.get(id)?.area === area),
			]),
		);
		const draft = {
			game: saved.game,
			seats: saved.seats,
			areas: saved.areas,
			height: saved.height,
			services: saved.rules.game.fixedListEntries,
			way: saved.way,
			answerSeconds: answerSecondsOf(saved.answerMs),
			...(saved.rules.game.deckChoices && {
				decks: saved.rules.game.deckRebuildLimit,
			}),
		};
		return buildOpeningPosition(
			draft,
			{ seed: saved.seed, tableId: saved.tableId, now: 0, histories },
			{ replaying: true },
		).table;
	}

	return {
		resolveTableOffer,
		isValidSetup,
		buildOpeningPosition,
		buildOpeningReplay,
	};
}

function buildOpeningPositionFactory({
	game,
	rule,
	shared,
	areaOrder,
	isValidSeat,
	seeded,
	fingerprint,
	ruleFingerprint,
	version,
	buildConfiguredRules,
	usesPlaces,
	buildPlayContext,
	acceptCandidate,
	isUniqueList,
	resolveTableOffer,
	isValidSetup,
	isOpeningRequestValid,
}) {
	return function buildOpeningPosition(
		draft,
		{ seed, tableId, now, histories = {} },
		{ candidate = false, replaying = false } = {},
	) {
		const rejected = { table: null, events: [] };
		if (!isOpeningRequestValid(draft, { seed, tableId, now })) return rejected;
		const setup = readSeatedDraft(draft, areaOrder, {
			isValidSeat,
			isUniqueList,
			nameLimit: shared.seatNames?.maximumCharacters,
		});
		if (!setup) return rejected;
		const { seats, playerNames } = setup;
		const offer = resolveTableOffer({
			areas: draft.areas,
			seats: seats.length,
			histories,
			candidate,
		});
		const services = draft.services ?? findDefaultOfferCount(rule, offer);
		if (!isValidSetup({ height: draft.height, offer, services, replaying }))
			return rejected;
		const decks = draft.decks ?? rule.deckRebuildLimit;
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
			replaying,
		});
		if (!prepared) return rejected;
		tablePosition.previouslyAnswered = [...answered].sort(compareText);
		if (usesPlaces)
			applyCycleOpening({
				table: tablePosition,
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
		if (candidate) acceptCandidate(tablePosition);
		return { table: tablePosition, events };
	};
}

function buildOpeningTable(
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
) {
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
	if (usesPlaces) {
		tablePosition.earlierAnswers = buildSeatAnswerCounts(seats, []);
		tablePosition.earlierMisses = [];
	}
	if (rule.heights) tablePosition.height = draft.height;
	if (rule.deckChoices) tablePosition.rules.game.deckRebuildLimit = decks;
	const events = [
		{
			type: "started",
			tableId,
			restartedAreas: offer.restart ? [...areas] : [],
		},
	];
	return { tablePosition, areas, events };
}

function readSeatedDraft(
	draft,
	areaOrder,
	{ isValidSeat, isUniqueList, nameLimit },
) {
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
	if (
		!(
			isUniqueList(seats.map((seat) => seat.id)) &&
			seats.every(isValidSeat) &&
			isUniqueList(seats.flatMap((seat) => seat.slots))
		)
	)
		return null;
	if (
		seats.some(
			(seat) => seat.slots.length !== 1 || seat.animals.length !== 1,
		) ||
		!isUniqueList(seats.flatMap((seat) => seat.animals))
	)
		return null;
	const playerNames = Object.fromEntries(
		seats.flatMap(({ id, slots }) => {
			const name = draft.players?.[slots[0]]?.name;
			return typeof name === "string" && name.trim()
				? [[id, formatSeatName(name, nameLimit)]]
				: [];
		}),
	);
	return { seats, playerNames };
}
