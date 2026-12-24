// The presentation reads the durable position and the receipts for this transition.

import {
	ACTION_CHOOSE,
	ACTION_CLOCK,
	ACTION_DRAW,
	ACTION_PLAY,
	ACTION_REMOVE,
	EVENT_BOARD_LAID,
	EVENT_CARD_DEALT,
	EVENT_DISCARDED,
	EVENT_DREW,
	EVENT_PLAYED,
	EVENT_REBUILT,
	EVENT_SHED,
	PHASE_OWING,
	PHASE_SUIT,
	STATE_QUESTION,
	ZONE_DECK,
	ZONE_PILE,
} from "../../../consts/game-vocabulary.mjs";
import { buildNumberedLastCardCopies } from "../../../engine/card-places.mjs";
import { countDecksLeft } from "../../../engine/count-decks-left.mjs";
import {
	CARD_FACE_COLLECT,
	CARD_FACE_PHYSICAL,
	CARD_FACE_QUESTION,
	MOVE_BOARD_DEAL,
	MOVE_DEAL,
	MOVE_DISCARD,
	MOVE_DROP,
	MOVE_GATHER,
	MOVE_PLAY,
	MOVE_TAKE,
	QUESTION_CLOSED,
} from "../consts/table-vocabulary.mjs";
import { buildCollectStandings } from "./games/game-collect.mjs";
import { formatHandZone } from "./hands.mjs";
import { buildPrompt, findOwlPromptKey, findShortOwlKey } from "./owl.mjs";
import { buildTableStandings } from "./table-rank.mjs";
import { findCoverReason } from "./table-time.mjs";

const buildSceneStandings = (tablePosition, rule, signals) => {
	const standings = buildTableStandings(tablePosition, rule);
	const aims = tablePosition.collect
		? buildCollectStandings(tablePosition)
		: [];
	const plates = Object.fromEntries(
		standings.map((row) => [
			row.seat,
			{
				...row,
				...aims.find((aim) => aim.seat === row.seat),
				...tablePosition.answerCounts[row.seat],
				gold: row.seat === signals.gold,
				...(tablePosition.ladder && {
					rung: row.keys[0],
					share:
						(row.keys[0] - tablePosition.rules.game.base) /
						tablePosition.height,
				}),
			},
		]),
	);
	return { standings, plates };
};

const buildSceneMove = ({ kind, card, from, to }) => ({
	kind,
	card,
	from,
	to,
});

const buildSceneMoves = (events) => {
	return events.flatMap((event) => {
		const hand = formatHandZone(event.seat);
		switch (event.type) {
			case EVENT_BOARD_LAID:
				return event.ids.map((id) =>
					buildSceneMove({
						kind: MOVE_BOARD_DEAL,
						card: id,
						from: ZONE_DECK,
						to: "board",
					}),
				);
			case EVENT_CARD_DEALT:
				return buildSceneMove({
					kind: MOVE_DEAL,
					card: event.id,
					from: ZONE_DECK,
					to: hand,
				});
			case EVENT_PLAYED:
				return buildSceneMove({
					kind: MOVE_PLAY,
					card: event.id,
					from: hand,
					to: ZONE_PILE,
				});
			case EVENT_DISCARDED:
				return buildSceneMove({
					kind: MOVE_DISCARD,
					card: event.id,
					from: ZONE_DECK,
					to: ZONE_PILE,
				});
			case EVENT_DREW:
				return buildSceneMove({
					kind: MOVE_TAKE,
					card: event.id,
					from: ZONE_DECK,
					to: hand,
				});
			case EVENT_SHED:
				return buildSceneMove({
					kind: MOVE_DROP,
					card: event.id,
					from: hand,
					to: ZONE_PILE,
				});
			case EVENT_REBUILT:
				return [
					buildSceneMove({
						kind: MOVE_GATHER,
						card: event.ids,
						from: ZONE_PILE,
						to: "shuffle",
					}),
					buildSceneMove({
						kind: "lay",
						card: event.ids,
						from: "shuffle",
						to: ZONE_DECK,
					}),
				];
			default:
				return [];
		}
	});
};

const resolveControlTarget = (action) => {
	if (action.type === ACTION_DRAW) return ZONE_DECK;
	if ([ACTION_CHOOSE, ACTION_PLAY, ACTION_REMOVE].includes(action.type))
		return action.id;
	return action.suit ?? action.choice ?? action.type;
};

const buildSceneCaptions = (tablePosition, shouldShowCardCaptions) => {
	const captions = {};
	if (
		shouldShowCardCaptions &&
		tablePosition.ledger &&
		!tablePosition.collect
	) {
		for (const { placeId, questionId } of tablePosition.ledger.attempts)
			captions[placeId] = tablePosition.ledger.questions[questionId].area;
		for (const [id, questionId] of Object.entries(tablePosition.cardQuestions))
			captions[id] = tablePosition.ledger.questions[questionId].area;
	}
	return captions;
};

const buildSceneDeck = (tablePosition, controls) => {
	const turn = tablePosition.turnSeat;
	const debt = tablePosition.owed?.[turn]?.[0];
	const count = tablePosition.zones[ZONE_DECK]?.length ?? 0;
	const isDeckArrowShown =
		count > 0 && controls.some(({ action }) => action.type === ACTION_DRAW);
	const top = tablePosition.zones[ZONE_PILE]?.at(-1);
	const followSuit = tablePosition.lastCard?.followSuit;
	const followMark =
		top && followSuit && tablePosition.cardPlaces[top].suit !== followSuit
			? followSuit
			: null;
	return { debt, count, isDeckArrowShown, followMark };
};

const findScenePromptKey = (tablePosition, events, { debt, actions }) => {
	if (events.some((event) => event.type === EVENT_REBUILT)) {
		return "rebuilt";
	}
	if (tablePosition.phase === PHASE_OWING && debt) {
		return `take.${debt.reason}`;
	}
	if (tablePosition.finishingRound && !tablePosition.question) {
		return "round.finishing";
	}
	return findOwlPromptKey(tablePosition, actions);
};

const buildSceneLights = (tablePosition, controls, { cover, signals }) => {
	const lit = controls
		.filter(
			({ action, target }) =>
				target === ZONE_DECK ||
				[ACTION_CHOOSE, ACTION_PLAY, ACTION_REMOVE].includes(action.type),
		)
		.map((control) => control.target);
	const focus = lit.find((target) => target !== ZONE_DECK) ?? lit[0] ?? null;
	// The plate's edge marks the turn independently of which cards can be pressed.
	const findCardSeat = (id) =>
		tablePosition.seats.find(({ id: seat }) =>
			tablePosition.zones[formatHandZone(seat)]?.includes(id),
		)?.id;
	const lights = {
		actor: signals.inTurn,
		seats: cover ? [] : [...new Set(lit.map(findCardSeat).filter(Boolean))],
		deck: !cover && lit.includes(ZONE_DECK),
	};
	if (signals.gold) lit.push(`plate:${signals.gold}`);
	return { lit, lights, focus };
};

// The heading already names the winners, so the line under it says only how the game ended.
export const buildEndPrompt = (tablePosition, variants) => {
	return buildPrompt({
		tablePosition,
		key: `ended.${tablePosition.report.reason}`,
		variants,
	});
};

export const findQuestionSeat = (tablePosition) =>
	tablePosition.question?.seats.length === 1
		? tablePosition.question.seats[0]
		: null;

export const readJudgedResult = (tablePosition) =>
	tablePosition.question?.judged ? tablePosition.results.at(-1) : null;

export const readSeatAnimal = (tablePosition, id) =>
	tablePosition.seats.find((seat) => seat.id === id)?.animals[0];

const buildOwlPromptFields = (
	tablePosition,
	actions,
	{ signals, key, focusedCard, boardLines },
) => {
	const actor = signals.actor ?? signals.inTurn;
	const focused = actions.find(
		(action) => action.type === ACTION_PLAY && action.id === focusedCard,
	);
	const fields = {
		seat: actor,
		shortKey: findShortOwlKey(tablePosition, key),
		questionId: tablePosition.question?.id ?? null,
		focusedCard: focused?.id ?? null,
		portrait: readSeatAnimal(tablePosition, actor),
		taken: tablePosition.takenThisTurn ?? 0,
	};
	const short = `table.${fields.shortKey}`;
	if (boardLines[short])
		fields.shortVariant = buildPrompt({
			tablePosition,
			key: short,
			variants: boardLines,
		}).variant;
	return fields;
};

export const findSeatSignals = (tablePosition, actions) => {
	const seats = new Set(actions.map((action) => action.seat).filter(Boolean));
	const actor =
		!tablePosition.covers.length && seats.size === 1 ? [...seats][0] : null;
	const inTurn =
		findQuestionSeat(tablePosition) ?? actor ?? tablePosition.turnSeat;
	return { actor, inTurn, gold: tablePosition.covers.length ? null : inTurn };
};

export const resolveCardFaceKind = (tablePosition) => {
	if (tablePosition.collect) return CARD_FACE_COLLECT;
	return tablePosition.cardPlaces ? CARD_FACE_PHYSICAL : CARD_FACE_QUESTION;
};

export const buildCardFaces = (tablePosition) => {
	const kind = resolveCardFaceKind(tablePosition);
	return {
		kind,
		copies:
			kind === CARD_FACE_PHYSICAL
				? buildNumberedLastCardCopies(Object.values(tablePosition.cardPlaces))
				: null,
	};
};

export const buildTableScene = (
	tablePosition,
	events,
	{
		actions,
		rule,
		variants,
		pileLayerCount,
		shouldShowCardCaptions = true,
		focusedCard = null,
		boardLines = {},
	},
) => {
	const controls = actions
		.filter((action) => action.type !== ACTION_CLOCK)
		.map((action) => ({ target: resolveControlTarget(action), action }));
	const { debt, count, isDeckArrowShown, followMark } = buildSceneDeck(
		tablePosition,
		controls,
	);
	const stumps =
		tablePosition.report?.places.map(({ seat, place }) => ({
			seat,
			place,
			animated: place === tablePosition.rules.shared.firstPlace,
		})) ?? [];
	const moves = buildSceneMoves(events);
	const cover = findCoverReason(tablePosition);
	const key = findScenePromptKey(tablePosition, events, {
		debt,
		actions,
	});
	const signals = findSeatSignals(tablePosition, actions);
	const fields = buildOwlPromptFields(tablePosition, actions, {
		signals,
		key,
		focusedCard,
		boardLines,
	});
	const { standings, plates } = buildSceneStandings(
		tablePosition,
		rule,
		signals,
	);
	const captions = buildSceneCaptions(tablePosition, shouldShowCardCaptions);
	const decks = tablePosition.zones[ZONE_DECK]
		? countDecksLeft(tablePosition)
		: null;
	const { lit, lights, focus } = buildSceneLights(tablePosition, controls, {
		cover,
		signals,
	});
	const resolveQuestionWindow = () => {
		if (cover || !tablePosition.question) {
			return QUESTION_CLOSED;
		}
		if (tablePosition.question.revealed) {
			return "verdict";
		}
		return STATE_QUESTION;
	};
	return {
		controls,
		lit,
		lights,
		deckArrow: isDeckArrowShown,
		stumps,
		signals,
		deck: { shown: count > 0, count },
		decksLeft: decks,
		isLastDeck: decks === 1,
		pile: tablePosition.zones[ZONE_PILE]?.slice(-pileLayerCount) ?? [],
		pileShown: Boolean(
			tablePosition.lastCard || tablePosition.collect || tablePosition.ladder,
		),
		followMark,
		questionWindow: resolveQuestionWindow(),
		handsInert: Boolean(
			cover || tablePosition.question || tablePosition.phase === PHASE_SUIT,
		),
		dealOwl: moves.some(
			(move) => move.kind === MOVE_DEAL || move.kind === MOVE_BOARD_DEAL,
		)
			? buildPrompt({
					tablePosition,
					key: "dealing",
					variants,
					fields: { seat: tablePosition.starter },
				})
			: null,
		standings,
		plates,
		owl: buildPrompt({ tablePosition, key, variants, fields }),
		owlCover: cover
			? buildPrompt({ tablePosition, key: `cover.${cover}`, variants })
			: null,
		endOwl: tablePosition.report
			? buildEndPrompt(tablePosition, variants)
			: null,
		captions,
		moves,
		focus,
	};
};

export const isMoveToPile = (move) => move.to === ZONE_PILE;
