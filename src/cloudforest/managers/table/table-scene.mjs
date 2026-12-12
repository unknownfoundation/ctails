// The presentation reads the durable position and the receipts for this transition.
import { handZone } from "../../engine/hands.mjs";
import { countDecksLeft } from "../../engine/deck/card-deck.mjs";
import { buildCollectStandings } from "../../engine/games/game-collect.mjs";
import { buildRankedReportRows } from "../../engine/table-rank.mjs";
import { QUESTION_PHASE } from "../../engine/table.mjs";
import { assignPlaces } from "../../engine/table-rank.mjs";
import { VERDICT_RIGHT, VERDICT_WRONG } from "../../engine/game-vocabulary.mjs";
import { GAME } from "../../engine/offer.mjs";
import { findOwlPromptKey } from "./owl.mjs";

const PILE_LAYERS = 8;
const PROMPT_HASH_MULTIPLIER = 31;

function scenePrompt(table, key, variants, fields = {}) {
	let hash = table.seed;
	for (const letter of key)
		hash = Math.imul(hash ^ letter.charCodeAt(0), PROMPT_HASH_MULTIPLIER);
	const index = ((hash >>> 0) + table.completedTurns) % variants[key].length;
	return { key, fields, index, variant: index };
}

// The heading already names the winners, so the line under it says only how the game ended.
export function buildEndPrompt(table, variants) {
	return scenePrompt(table, "ended." + table.report.reason, variants);
}

function sceneMoves(_table, events) {
	const move = (kind, card, from, to) => ({ kind, card, from, to });
	return events.flatMap((event) => {
		const hand = handZone(event.seat);
		switch (event.type) {
			case "boardLaid":
				return event.ids.map((id) => move("board-deal", id, "deck", "board"));
			case "cardDealt":
				return move("deal", event.id, "deck", hand);
			case "played":
				return move("play", event.id, hand, "pile");
			case "discarded":
				return move("discard", event.id, "deck", "pile");
			case "drew":
				return move("take", event.id, "deck", hand);
			case "shed":
				return move("drop", event.id, hand, "pile");
			case "rebuilt":
				return [
					move("gather", event.ids, "pile", "shuffle"),
					move("lay", event.ids, "shuffle", "deck"),
				];
			default:
				return [];
		}
	});
}

export function findSeatSignals(table, actions) {
	const seats = new Set(actions.map((action) => action.seat).filter(Boolean));
	const actor = !table.covers.length && seats.size === 1 ? [...seats][0] : null;
	const inTurn =
		table.question?.seats.length === 1
			? table.question.seats[0]
			: (actor ?? table.turnSeat);
	return { actor, inTurn, gold: table.covers.length ? null : inTurn };
}

export function findShortOwlKey(table, key) {
	if (table.covers.length) return "pause";
	if (table.game === GAME.lastCard) {
		const kind =
			table.question && table.cardPlaces?.[table.question.placeId]?.kind;
		if (key === "take.king" && table.owed[table.turnSeat][0].count === 2)
			return "takeTwo";
		if (kind === "king" && key === "verdict.wrong") return "missedKing";
		if (kind === "king" && key.startsWith("question.")) return "king";
		if (table.question) return table.lastCard.followSuit ? "choose" : null;
		if (key === "choose")
			return table.lastCard.followSuit ? "choose" : "opening";
		if (["draw", "suit"].includes(key)) return key;
	}
	if (
		(table.game === GAME.ladder && key === "choose") ||
		(table.game === GAME.flash && key === "flashChoose")
	)
		return table.game;
	return table.collect && key === "source" ? key : null;
}

function sceneCues(table, events, previous) {
	const cue = (name, after) => ({ name, after });
	const isLate =
		table.question?.judged && table.results.at(-1)?.outcome === "late";
	return events.flatMap((event) => {
		switch (event.type) {
			case "signal":
				return cue("sig" + event.seconds);
			case "picksChanged":
				return cue(previous?.question?.picks.length ? "change" : "choose");
			case "answerShown":
				return isLate
					? []
					: [
							cue(table.flash ? "flip" : "confirm"),
							...(table.lastCard ? [cue("turn", "cardTurn")] : []),
						];
			case "verdict":
				return event.seatOutcomes
					.filter((row) => row.outcome !== "late")
					.map((row) =>
						cue(
							row.outcome === VERDICT_RIGHT
								? table.ladder
									? "climb"
									: VERDICT_RIGHT
								: VERDICT_WRONG,
							table.lastCard && !previous?.question?.revealed
								? "verdict"
								: undefined,
						),
					);
			case "turnOpened":
				return previous && table.rules.game.handSize ? [cue("pass")] : [];
			default: {
				const name = {
					timeUp: "late",
					tick: "count",
					resumed: "resume",
					resumeRequired: "pause",
					covered: "pause",
					questionOpened: "turn",
					passed: "pass",
					suitNamed: "suit",
					dealWon: "dealwon",
					setMade: "dealwon",
				}[event.type];
				return name ? [cue(name)] : [];
			}
		}
	});
}

function controlTarget(action) {
	if (
		action.type === "draw" ||
		(action.type === "take" && action.source === "deck")
	)
		return "deck";
	if (["choose", "play", "remove"].includes(action.type)) return action.id;
	return action.suit ?? action.choice ?? action.type;
}

function buildSceneCaptions(table, areCaptionsShown) {
	const captions = {};
	if (areCaptionsShown && table.ledger && !table.collect) {
		for (const { placeId, questionId } of table.ledger.attempts)
			captions[placeId] = table.ledger.questions[questionId].area;
		for (const [id, questionId] of Object.entries(table.cardQuestions))
			captions[id] = table.ledger.questions[questionId].area;
	}
	return captions;
}

export function createBoardScene({
	decksLeft: countDecksLeft,
	collectStandings: buildCollectStandings,
	rankedReportRows: buildRankedReportRows,
	places: assignPlaces,
	QUESTION_PHASE,
	tableOwlKey: findOwlPromptKey,
}) {
	function buildSceneStandings(table, rule, signals) {
		const standings = rule.rank
			? buildRankedReportRows(table, rule)
			: assignPlaces(rule.standings(table), table.rules.shared.firstPlace);
		const aims = table.collect ? buildCollectStandings(table) : [];
		const plates = Object.fromEntries(
			standings.map((row) => [
				row.seat,
				{
					...row,
					...aims.find((a) => a.seat === row.seat),
					...table.answerCounts[row.seat],
					gold: row.seat === signals.gold,
					...(table.ladder && {
						rung: row.keys[0],
						share: (row.keys[0] - table.rules.game.base) / table.height,
					}),
				},
			]),
		);
		return { standings, plates };
	}

	return function buildScene(
		table,
		events,
		{
			actions,
			rule,
			variants,
			captionsShown: areCaptionsShown = true,
			focusedCard = null,
			previous = null,
			boardLines = {},
		},
	) {
		const controls = actions
			.filter((action) => action.type !== "clock")
			.map((action) => ({ target: controlTarget(action), action }));
		const turn = table.turnSeat;
		const debt = table.owed?.[turn]?.[0];
		const count = table.zones.deck?.length ?? 0;
		const isDeckArrowShown =
			count > 0 && controls.some(({ action }) => action.type === "draw");
		const top = table.zones.pile?.at(-1);
		const followSuit = table.lastCard?.followSuit;
		const followMark =
			top && followSuit && table.cardPlaces[top].suit !== followSuit
				? followSuit
				: null;
		const stumps =
			table.report?.places.map(({ seat, place }) => ({
				seat,
				place,
				animated: place === table.rules.shared.firstPlace,
			})) ?? [];
		const moves = sceneMoves(table, events);
		const cover = ["sleep", "away", "pause"].find((reason) =>
			table.covers.includes(reason),
		);
		const key = events.some((event) => event.type === "rebuilt")
			? "rebuilt"
			: table.phase === "owing" && debt
				? "take." + debt.reason
				: table.finishingRound && !table.question
					? "round.finishing"
					: findOwlPromptKey(table, actions);
		const signals = findSeatSignals(table, actions);
		const actor = signals.actor ?? signals.inTurn;
		const focused = actions.find(
			(action) => action.type === "play" && action.id === focusedCard,
		);
		const fields = {
			seat: actor,
			shortKey: findShortOwlKey(table, key),
			questionId: table.question?.id ?? null,
			focusedCard: focused?.id ?? null,
			portrait: table.seats.find((row) => row.id === actor)?.animals[0],
			taken: table.takenThisTurn ?? 0,
		};
		const short = "table." + fields.shortKey;
		if (boardLines[short])
			fields.shortVariant = scenePrompt(table, short, boardLines).variant;
		const { standings, plates } = buildSceneStandings(table, rule, signals);
		const captions = buildSceneCaptions(table, areCaptionsShown);
		const decks = table.zones.deck ? countDecksLeft(table) : null;
		const lit = controls
			.filter(
				({ action, target }) =>
					target === "deck" ||
					["choose", "play", "remove"].includes(action.type),
			)
			.map((control) => control.target);
		const focus = lit.find((target) => target !== "deck") ?? lit[0] ?? null;
		// The light names where a press is wanted: a bright light on every hand whose cards can be pressed and on the deck when it
		// can be pressed, a dim one on the seat in turn when its own hand waits; the plate's edge stays the turn's mark.
		const handOf = (id) =>
			table.seats.find(({ id: seat }) =>
				table.zones[handZone(seat)]?.includes(id),
			)?.id;
		const lights = {
			actor: signals.inTurn ?? null,
			seats: cover ? [] : [...new Set(lit.map(handOf).filter(Boolean))],
			deck: !cover && lit.includes("deck"),
		};
		if (signals.gold) lit.push("plate:" + signals.gold);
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
			pile: table.zones.pile?.slice(-PILE_LAYERS) ?? [],
			pileShown: Boolean(table.lastCard || table.collect || table.ladder),
			followMark,
			questionWindow:
				cover || !table.question
					? "closed"
					: table.question.revealed
						? "verdict"
						: QUESTION_PHASE,
			handsInert: Boolean(cover || table.question || table.phase === "suit"),
			dealOwl: moves.some(
				(move) => move.kind === "deal" || move.kind === "board-deal",
			)
				? scenePrompt(table, "dealing", variants, { seat: table.starter })
				: null,
			standings,
			plates,
			owl: scenePrompt(table, key, variants, fields),
			owlCover: cover ? scenePrompt(table, "cover." + cover, variants) : null,
			endOwl: table.report ? buildEndPrompt(table, variants) : null,
			captions,
			moves,
			focus,
			cues: sceneCues(table, events, previous),
		};
	};
}

export function buildScene(table, events, options) {
	return createBoardScene({
		decksLeft: countDecksLeft,
		collectStandings: buildCollectStandings,
		rankedReportRows: buildRankedReportRows,
		places: assignPlaces,
		QUESTION_PHASE,
		tableOwlKey: findOwlPromptKey,
	})(table, events, options);
}
