// Starts and advances a single shared-screen game using injected services.
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	VERDICT_WRONG,
	VERDICT_LATE,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import { resolveCollectListRule } from "./games/collect-list-rule.mjs";
import {
	COLLECT_NO_LIST,
	findDefaultOfferCount,
	resolveSelectedOffer,
	spokenWay,
} from "../../../engine/offer.mjs";
import { buildPositionRandom, drawStartingSeat } from "./deck/random-draws.mjs";
import { requireWrongChoices } from "./questions/choice-supply.mjs";
import {
	listAnsweredIds,
	selectSampledChoices,
	hasExactPicks,
} from "./questions/choice-sampling.mjs";
import {
	buildSeatAnswerCounts,
	applyRetainedOpenedPass,
	applyAcceptedResults,
} from "./questions/answer-counts.mjs";
import {
	isTableCheckpointValid,
	resolveCheckpointRules,
} from "./table-checkpoint.mjs";
import { findSnapshotVersion } from "../../../engine/checkpoint-version.mjs";
import { buildTableReport } from "./table-report.mjs";
import {
	listCycleActions,
	startCycle,
	applyCycleAction,
} from "./table-cycle.mjs";
import { readCardSuit } from "../../../engine/deck/deck-vocabulary.mjs";
import { buildQuestionAttempt } from "./questions/question-ledger.mjs";
import {
	buildInitialTime,
	applyElapsedTime,
	applyCoverChange,
	CHECKPOINT_MS,
} from "./table-time.mjs";

export const ABANDON = "abandon";
export const answerSecondsOf = (milliseconds) =>
	milliseconds / MILLISECONDS_PER_SECOND;
const RESUMED = "resumed";
const SEED_RANGE = 4294967296;
const outcomes = [VERDICT_RIGHT, VERDICT_WRONG, VERDICT_LATE];
const questionModes = ["pick", spokenWay];
export const coverActions = [
	"pause",
	"hide",
	"sleep",
	"visible",
	"wake",
	"resume",
];

const isUniqueList = (list) =>
	Array.isArray(list) && new Set(list).size === list.length;
const isWholeNumber = (count) => Number.isSafeInteger(count) && count >= 0;

export function buildTableEngine({
	cards,
	areaOrder,
	game,
	rule,
	shared,
	seeded,
	fingerprint,
}) {
	if (game.id !== rule.id) throw new Error("Game and effective rules disagree");
	const { keepScreenAwake, owlVariants, portraits, ...sharedPlay } = shared;
	const {
		dataGame,
		fingerprint: offerFingerprint,
		caption,
		captionShown,
		...gamePlay
	} = rule;
	const fixedBoard = game.id === GAME.flash;
	const usesPlaces = !fixedBoard;
	if (usesPlaces) delete sharedPlay.stock;
	else delete sharedPlay.deck;
	const ledgerRules = {
		bands: rule.answerBandsByType,
		accepts: game.acceptsQuestion,
	};
	const buildConfiguredRules = (services) =>
		structuredClone({
			shared: sharedPlay,
			game: resolveCollectListRule(gamePlay, services),
		});
	const playRules = buildConfiguredRules(
		rule.listKits ? rule.listKits.at(-1).services : undefined,
	);
	const {
		ruleFingerprint,
		legacyCollectRules,
		legacyCollectFingerprint,
		legacyFlashRules,
		legacyFlashFingerprint,
	} = resolveCheckpointRules(game, rule, gamePlay, playRules, fixedBoard);
	if (rule.ways.includes("pick")) {
		for (const card of cards)
			requireWrongChoices(card, shared.wrongChoiceCount);
	}
	const version = findSnapshotVersion(game.id);
	const { lastTicks } = shared.timer;
	const records = new Map(
		structuredClone(cards).map((cardRecord) => [cardRecord.id, cardRecord]),
	);
	const candidateTables = new WeakSet();

	const requireCard = (id) => {
		if (!records.has(id)) throw new Error("Unknown play card " + id);
		return records.get(id);
	};

	const requirePlace = (tablePosition, id) => {
		if (!Object.hasOwn(tablePosition.cardPlaces, id))
			throw new Error("Unknown physical place " + id);
		return tablePosition.cardPlaces[id];
	};
	const listQuestionCandidates = (tablePosition, id) =>
		game.questionFor(tablePosition, id, ledgerRules.bands);
	const isPlaceReady = (tablePosition, id) =>
		game.questionFor
			? listQuestionCandidates(tablePosition, id).length > 0
			: Object.hasOwn(tablePosition.cardQuestions, id);
	const advance = (tablePosition, action, api) =>
		usesPlaces
			? applyCycleAction(tablePosition, action, game, api)
			: game.applyTableAction(tablePosition, action, api);

	function buildPlayContext(tablePosition, events) {
		const random = buildPositionRandom(tablePosition, seeded);
		const canAsk = usesPlaces
			? (id) => isPlaceReady(tablePosition, id)
			: (id) => !Object.hasOwn(tablePosition.flash.slots, id);
		const applyEvent = (type, detail = {}) => events.push({ type, ...detail });
		const { requireZone, applyCardMove } = buildZoneOperations(tablePosition);
		function applyQuestionOpening(
			id,
			seats,
			{ zone: owner, mode = tablePosition.way, questionId: boundQuestion } = {},
		) {
			if (
				!questionModes.includes(mode) ||
				!isUniqueList(seats) ||
				!seats.length ||
				seats.some(
					(seatId) => !tablePosition.seats.some((row) => row.id === seatId),
				)
			)
				throw new Error("Invalid question mode or seats");
			if (
				tablePosition.question ||
				!requireZone(owner).includes(id) ||
				((!usesPlaces || !boundQuestion) && !canAsk(id))
			)
				throw new Error("Cannot open " + id);
			const selectQuestionChoices = (question) =>
				mode === "pick"
					? selectSampledChoices(question, random, shared.wrongChoiceCount)
					: [];
			let questionId = id,
				choices;
			if (usesPlaces) {
				const opened = buildQuestionAttempt(
					tablePosition.ledger,
					requirePlace(tablePosition, id),
					{
						...ledgerRules,
						candidates: boundQuestion
							? [tablePosition.ledger.questions[boundQuestion]]
							: listQuestionCandidates(tablePosition, id),
						seat: seats[0],
						random,
						choices: (question) =>
							selectQuestionChoices(requireCard(question.id)),
						answered: new Set(tablePosition.previouslyAnswered),
					},
				);
				applyRetainedOpenedPass(tablePosition, opened, game);
				questionId = opened.attempt.questionId;
				choices = opened.attempt.choices;
			} else {
				if (!boundQuestion)
					throw new Error("No matching Flash question for " + id);
				questionId = tablePosition.flash.slots[id] = boundQuestion;
				choices = selectQuestionChoices(requireCard(questionId));
				tablePosition.asked.push(id);
			}
			tablePosition.question = {
				id: questionId,
				seats: [...seats],
				owner,
				mode,
				choices,
				required: requireCard(questionId).right.length,
				picks: [],
				revealed: false,
				judged: false,
				...(usesPlaces ? { placeId: id } : { slotId: id }),
			};
			tablePosition.answerLeftMs = tablePosition.answerMs;
			tablePosition.signalsSent = [];
			tablePosition.phase = STATE_QUESTION;
			applyEvent("questionOpened", {
				id: questionId,
				seats: [...seats],
				choices: [...choices],
				...(usesPlaces ? { placeId: id } : { slotId: id }),
			});
		}
		function applyQuestionReveal(extraPointers = []) {
			const activeQuestion = tablePosition.question;
			if (activeQuestion.revealed) return;
			const cardRecord = requireCard(activeQuestion.id);
			const pointers = [...new Set([...cardRecord.rests_on, ...extraPointers])];
			activeQuestion.revealed = true;
			tablePosition.answerLeftMs = null;
			delete tablePosition.answerDeadline;
			tablePosition.phase = "shown";
			applyEvent("answerShown", {
				area: cardRecord.area,
				id: activeQuestion.id,
				pointers,
			});
		}
		function applyVerdict(rows) {
			const activeQuestion = tablePosition.question;
			if (
				activeQuestion.judged ||
				!activeQuestion.revealed ||
				rows.length !== activeQuestion.seats.length ||
				!activeQuestion.seats.every((seatId) =>
					rows.some((row) => row.seat === seatId),
				)
			) {
				throw new Error("Invalid verdict for " + activeQuestion.id);
			}
			const cardRecord = requireCard(activeQuestion.id);
			activeQuestion.judged = true;
			const accepted = rows.map((row) => {
				if (!outcomes.includes(row.outcome))
					throw new Error("Unknown outcome " + row.outcome);
				const physical = usesPlaces
					? requirePlace(tablePosition, activeQuestion.placeId)
					: null;
				const fields = physical
					? {
							placeId: activeQuestion.placeId,
							kind: physical.kind,
							...(physical.suit && { suit: physical.suit }),
						}
					: {
							kind: cardRecord.kind,
							suit: readCardSuit(cardRecord),
							slotId: activeQuestion.slotId,
						};
				return {
					...row,
					id: activeQuestion.id,
					...fields,
					picks: [...activeQuestion.picks],
				};
			});
			applyAcceptedResults(tablePosition, accepted, usesPlaces);
			const event = {
				type: "verdict",
				id: activeQuestion.id,
				seatOutcomes: accepted,
				deltas: [],
			};
			events.push(event);
			advance(tablePosition, { type: "verdict", rows: accepted }, api);
			event.deltas = accepted.map((row) => row.delta ?? 0);
		}
		function applyGameEnd(reason) {
			if (tablePosition.endReason) throw new Error("Table has ended");
			if (!game.endReasons.includes(reason))
				throw new Error("Unknown end reason " + reason);
			tablePosition.endReason = reason;
			tablePosition.report = buildTableReport(
				tablePosition,
				reason,
				game,
				requireCard,
				usesPlaces,
				shared.firstPlace,
			);
			tablePosition.runningSince = null;
			applyEvent("ended", { reason, report: tablePosition.report });
		}
		const api = {
			random,
			applyEvent,
			requireCard,
			requirePlace: (id) => requirePlace(tablePosition, id),
			requireZone,
			applyCardMove,
			applyQuestionOpening,
			applyQuestionReveal,
			applyVerdict,
			applyGameEnd,
			askable: canAsk,
		};
		return api;
	}

	let recentCandidate;
	function resolveTableOffer(areas, seats, histories, candidate) {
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

	function isValidSetup(height, offer, services, replaying = false) {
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

	function buildOpeningPosition(
		draft,
		{ seed, tableId, now, histories = {} },
		candidate,
		{ replaying = false } = {},
	) {
		const rejected = { table: null, events: [] };
		if (
			draft.game !== game.id ||
			!Array.isArray(draft.seats) ||
			!draft.seats.length ||
			!rule.ways.includes(draft.way) ||
			!shared.timer.choices.includes(draft.answerSeconds) ||
			!isWholeNumber(seed) ||
			seed >= SEED_RANGE ||
			!tableId ||
			!Number.isFinite(now)
		)
			return rejected;
		const setup = readSeatedDraft(
			draft,
			areaOrder,
			isValidSeat,
			shared.seatNames?.maximumCharacters,
		);
		if (!setup) return rejected;
		const { seats, playerNames } = setup;
		const offer = resolveTableOffer(
			draft.areas,
			seats.length,
			histories,
			candidate,
		);
		const services = draft.services ?? findDefaultOfferCount(rule, offer);
		if (!isValidSetup(draft.height, offer, services, replaying))
			return rejected;
		const decks = draft.decks ?? rule.deckRebuildLimit;
		if (rule.deckChoices && !rule.deckChoices.includes(decks)) return rejected;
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
		tablePosition.previouslyAnswered = [...answered].sort();
		if (fixedBoard) tablePosition.pool = [...prepared.ordered].sort();
		if (usesPlaces)
			startCycle(
				tablePosition,
				game,
				buildPlayContext(tablePosition, events),
				prepared,
			);
		else
			game.deal(
				tablePosition,
				buildPlayContext(tablePosition, events),
				prepared,
			);
		if (candidate) candidateTables.add(tablePosition);
		return { table: tablePosition, events };
	}

	function listLegalActions(tablePosition) {
		if (!tablePosition || tablePosition.endReason) return [];
		const actions = coverActions
			.filter((type) =>
				applyCoverChange(
					{ ...tablePosition, covers: [...tablePosition.covers] },
					type,
					tablePosition.runningSince,
				),
			)
			.map((type) => ({ type }));
		// End game stands in every pause, whatever stopped the game: a tab left, a device asleep or the player's own Pause
		if (tablePosition.covers.length) actions.push({ type: ABANDON });
		if (tablePosition.covers.length) return actions;
		const access = usesPlaces
			? {
					place: (id) => requirePlace(tablePosition, id),
					askable: (id) => isPlaceReady(tablePosition, id),
				}
			: { card: requireCard };
		actions.push(
			{ type: "clock" },
			...(usesPlaces
				? listCycleActions(tablePosition, game, access)
				: game.listLegalActions(tablePosition, access)),
		);
		const activeQuestion = tablePosition.question;
		if (!activeQuestion || activeQuestion.judged) return actions;
		const fields = { id: activeQuestion.id, seat: activeQuestion.seats[0] };
		if (activeQuestion.mode === "pick" && !activeQuestion.revealed) {
			const full =
				activeQuestion.required > 1 &&
				activeQuestion.picks.length >= activeQuestion.required;
			for (const choice of activeQuestion.choices) {
				if (!full || activeQuestion.picks.includes(choice))
					actions.push({ type: "pick", choice, ...fields });
			}
			if (activeQuestion.picks.length === activeQuestion.required)
				actions.push({ type: "confirm", ...fields });
		}
		if (activeQuestion.mode === spokenWay) {
			if (activeQuestion.revealed)
				for (const outcome of [VERDICT_RIGHT, VERDICT_WRONG])
					actions.push({ type: "mark", outcome, ...fields });
			else actions.push({ type: "show", ...fields });
		}
		return actions;
	}

	function buildPositionCopy(previous) {
		if (usesPlaces) {
			const { cardPlaces, ledger, ...rest } = previous;
			return {
				...structuredClone(rest),
				cardPlaces: { ...cardPlaces },
				ledger: { ...ledger },
			};
		}
		return structuredClone(previous);
	}

	function applyTableAction(
		previous,
		action,
		ownedCandidate = false,
		answerStartsAt,
	) {
		const reject = { table: previous, events: [] };
		if (
			previous.tableId !== action.tableId ||
			previous.revision !== action.revision ||
			!Number.isFinite(action.now) ||
			(previous.runningSince !== null && action.now < previous.runningSince) ||
			!listLegalActions(previous).some((option) =>
				isMatchingAction(option, action),
			)
		)
			return reject;
		const tablePosition = ownedCandidate
			? previous
			: buildPositionCopy(previous);
		const events = applyElapsedTime(tablePosition, action.now, answerStartsAt);
		const play = buildPlayContext(tablePosition, events);
		const activeQuestion = tablePosition.question;
		const clockExpired = events.some((event) => event.type === "timeUp");
		const applyQuestionVerdict = (outcome) =>
			play.applyVerdict(
				activeQuestion.seats.map((seat) => ({ seat, outcome })),
			);
		if (clockExpired) {
			activeQuestion.picks = [];
			play.applyQuestionReveal();
			applyQuestionVerdict("late");
		}
		if (coverActions.includes(action.type)) {
			applyCoverChange(tablePosition, action.type, action.now);
			play.applyEvent(
				!tablePosition.covers.length
					? RESUMED
					: tablePosition.covers.includes("pause")
						? "resumeRequired"
						: "covered",
				{ reasons: [...tablePosition.covers] },
			);
		} else if (action.type === ABANDON) {
			tablePosition.endReason = ABANDON;
			tablePosition.runningSince = null;
			play.applyEvent("abandoned");
		} else if (!clockExpired && action.type !== "clock") {
			applyTablePress(tablePosition, action, play, {
				activeQuestion,
				judge: applyQuestionVerdict,
				card: requireCard,
				advance,
				usesPlaces,
			});
		}
		advanceCheckpointRevision(tablePosition, action, events, clockExpired);
		return { table: tablePosition, events };
	}

	function isValidSeat(seat) {
		return (
			seat &&
			typeof seat.id === "string" &&
			seat.id.length > 0 &&
			Object.keys(seat).every((key) =>
				["id", "slots", "animals"].includes(key),
			) &&
			Array.isArray(seat.slots) &&
			isUniqueList(seat.slots) &&
			seat.slots.every(isWholeNumber) &&
			Array.isArray(seat.animals) &&
			seat.animals.every(
				(animal) =>
					typeof animal === "string" &&
					(!portraits || portraits.includes(animal)),
			)
		);
	}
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
			false,
			{ replaying: true },
		).table;
	}

	const isCheckpointValid = (table) =>
		isTableCheckpointValid(table, {
			version,
			fingerprint,
			ruleFingerprint,
			game,
			rule,
			shared,
			areaOrder,
			records,
			playRules,
			resolveTableOffer,
			isValidSetup,
			card: requireCard,
			isValidSeat,
			legacyCollectRules,
			legacyCollectFingerprint,
			legacyFlashRules,
			legacyFlashFingerprint,
			buildConfiguredRules,
			whole: isWholeNumber,
			isUniqueList: isUniqueList,
			cardSuit: readCardSuit,
			seedRange: SEED_RANGE,
			outcomes: outcomes,
			answerSecondsOf,
			lastTicks,
			opening: () => buildOpeningReplay(table),
			replayChoices: (opened) => {
				const random = buildPositionRandom(opened, seeded);
				return (id) =>
					selectSampledChoices(
						requireCard(id),
						random,
						shared.wrongChoiceCount,
					);
			},
			...(usesPlaces && {
				place: (id) => requirePlace(table, id),
				askable: (id) => isPlaceReady(table, id),
			}),
		});
	return {
		start: (draft, inputs) => buildOpeningPosition(draft, inputs),
		startCandidate: (draft, inputs) =>
			buildOpeningPosition(draft, inputs, true),
		applyTableAction: (table, action, answerStartsAt) =>
			applyTableAction(table, action, false, answerStartsAt),
		listLegalActions,
		isCheckpointValid,
		areas: [...areaOrder],
		advanceCandidate(table, action) {
			if (!candidateTables.has(table))
				throw new Error("A candidate trial must own its table");
			return applyTableAction(table, action, true);
		},
	};
}

function isMatchingAction(legalAction, action) {
	const fields = Object.keys(action).filter(
		(key) => !["now", "revision", "tableId"].includes(key),
	);
	return (
		fields.length === Object.keys(legalAction).length &&
		fields.every(
			(key) =>
				Object.hasOwn(legalAction, key) && legalAction[key] === action[key],
		)
	);
}

function buildZoneOperations(tablePosition) {
	const requireZone = (name) => {
		if (name === "stock") return tablePosition.stock;
		if (!Object.hasOwn(tablePosition.zones, name))
			tablePosition.zones[name] = [];
		return tablePosition.zones[name];
	};
	const applyCardMove = (id, from, to, { index } = {}) => {
		const source = requireZone(from);
		const i = source.indexOf(id);
		if (i < 0 || from === to || to === "stock")
			throw new Error(
				"Invalid card move " + id + " from " + from + " to " + to,
			);
		source.splice(i, 1);
		const destination = requireZone(to);
		destination.splice(index ?? destination.length, 0, id);
	};
	return { requireZone, applyCardMove };
}

function applyTablePress(
	tablePosition,
	action,
	play,
	{ activeQuestion, judge, card: readCard, advance, usesPlaces },
) {
	switch (action.type) {
		case "next":
			if (activeQuestion?.judged && !usesPlaces) tablePosition.completedTurns++;
			advance(tablePosition, action, play);
			break;
		case "pick":
			if (activeQuestion.required === 1) activeQuestion.picks = [action.choice];
			else if (activeQuestion.picks.includes(action.choice))
				activeQuestion.picks = activeQuestion.picks.filter(
					(choice) => choice !== action.choice,
				);
			else activeQuestion.picks.push(action.choice);
			play.applyEvent("picksChanged", {
				id: activeQuestion.id,
				picks: [...activeQuestion.picks],
			});
			break;
		case "confirm":
			play.applyQuestionReveal();
			judge(
				hasExactPicks(activeQuestion.picks, readCard(activeQuestion.id).right)
					? VERDICT_RIGHT
					: VERDICT_WRONG,
			);
			break;
		case "show":
			play.applyQuestionReveal();
			break;
		case "mark":
			judge(action.outcome);
			break;
		default:
			advance(tablePosition, action, play);
	}
}

function advanceCheckpointRevision(
	tablePosition,
	action,
	events,
	clockExpired,
) {
	if (
		action.type !== "clock" ||
		clockExpired ||
		events.some((event) => event.type === "signal") ||
		tablePosition.activeMs - tablePosition.checkpointMs >= CHECKPOINT_MS
	) {
		tablePosition.revision++;
		tablePosition.checkpointMs = tablePosition.activeMs;
	}
}

function readSeatedDraft(draft, areaOrder, isValidSeat, nameLimit) {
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
		!isUniqueList(seats.map((seat) => seat.id)) ||
		!seats.every(isValidSeat) ||
		!isUniqueList(seats.flatMap((seat) => seat.slots))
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
				? [[id, [...name.trim()].slice(0, nameLimit).join("")]]
				: [];
		}),
	);
	return { seats, playerNames };
}
