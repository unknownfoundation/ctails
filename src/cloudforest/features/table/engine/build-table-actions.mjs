// List and apply the actions of one table position, including cover transitions.
import {
	VERDICT_RIGHT,
	VERDICT_WRONG,
	ANSWERS_ALOUD,
	VERDICT_LATE,
	ANSWERS_PICK,
	COVER_REASON_PAUSE,
	ACTION_CLOCK,
	ACTION_PICK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
	ACTION_NEXT,
} from "../../../consts/game-vocabulary.mjs";
import { hasExactPicks } from "./questions/choice-sampling.mjs";
import { listCycleActions } from "./table-cycle.mjs";
import {
	applyElapsedTime,
	applyCoverChange,
	CHECKPOINT_MS,
} from "./table-time.mjs";
const RESUMED = "resumed";

export function buildTableActions({
	usesPlaces,
	requirePlace,
	isPlaceReady,
	requireCard,
	game,
	buildPlayContext,
	advance,
	coverActions,
	abandon,
}) {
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
		if (tablePosition.covers.length) actions.push({ type: abandon });
		if (tablePosition.covers.length) return actions;
		const access = usesPlaces
			? {
					place: (id) => requirePlace(tablePosition, id),
					askable: (id) => isPlaceReady(tablePosition, id),
				}
			: { card: requireCard };
		actions.push(
			{ type: ACTION_CLOCK },
			...(usesPlaces
				? listCycleActions(tablePosition, game, access)
				: game.listLegalActions(tablePosition, access)),
		);
		return listQuestionActions(tablePosition, actions);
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
		{ ownedCandidate = false, answerStartsAt } = {},
	) {
		const reject = { table: previous, events: [] };
		if (!isAcceptedAction(previous, action)) return reject;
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
			applyQuestionVerdict(VERDICT_LATE);
		}
		if (coverActions.includes(action.type)) {
			applyCoverChange(tablePosition, action.type, action.now);
			const resolveCoverEvent = () => {
				if (!tablePosition.covers.length) {
					return RESUMED;
				}
				if (tablePosition.covers.includes(COVER_REASON_PAUSE)) {
					return "resumeRequired";
				}
				return "covered";
			};
			play.applyEvent(resolveCoverEvent(), {
				reasons: [...tablePosition.covers],
			});
		} else if (action.type === abandon) {
			tablePosition.endReason = abandon;
			tablePosition.runningSince = null;
			play.applyEvent("abandoned");
		} else if (!clockExpired && action.type !== ACTION_CLOCK) {
			applyTablePress(tablePosition, action, {
				play,
				activeQuestion,
				applyQuestionVerdict,
				card: requireCard,
				advance,
				usesPlaces,
			});
		}
		advanceCheckpointRevision(tablePosition, action, { events, clockExpired });
		return { table: tablePosition, events };
	}

	function isAcceptedAction(previous, action) {
		return !(
			previous.tableId !== action.tableId ||
			previous.revision !== action.revision ||
			!Number.isFinite(action.now) ||
			(previous.runningSince !== null && action.now < previous.runningSince) ||
			!listLegalActions(previous).some((option) =>
				isMatchingAction(option, action),
			)
		);
	}
	return { listLegalActions, applyTableAction };
}

function listQuestionActions(tablePosition, existingActions) {
	const activeQuestion = tablePosition.question;
	const actions = [...existingActions];
	if (!activeQuestion || activeQuestion.judged) return actions;
	const fields = { id: activeQuestion.id, seat: activeQuestion.seats[0] };
	if (activeQuestion.mode === ANSWERS_PICK && !activeQuestion.revealed) {
		const full =
			activeQuestion.required > 1 &&
			activeQuestion.picks.length >= activeQuestion.required;
		for (const choice of activeQuestion.choices) {
			if (!full || activeQuestion.picks.includes(choice))
				actions.push({ type: ACTION_PICK, choice, ...fields });
		}
		if (activeQuestion.picks.length === activeQuestion.required)
			actions.push({ type: ACTION_CONFIRM, ...fields });
	}
	if (activeQuestion.mode === ANSWERS_ALOUD) {
		if (activeQuestion.revealed)
			for (const outcome of [VERDICT_RIGHT, VERDICT_WRONG])
				actions.push({ type: ACTION_MARK, outcome, ...fields });
		else actions.push({ type: ACTION_SHOW, ...fields });
	}
	return actions;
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

function applyTablePress(
	tablePosition,
	action,
	{
		play,
		activeQuestion,
		applyQuestionVerdict,
		card: readCard,
		advance,
		usesPlaces,
	},
) {
	switch (action.type) {
		case ACTION_NEXT:
			if (activeQuestion?.judged && !usesPlaces) tablePosition.completedTurns++;
			advance(tablePosition, action, play);
			break;
		case ACTION_PICK:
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
		case ACTION_CONFIRM:
			play.applyQuestionReveal();
			applyQuestionVerdict(
				hasExactPicks(activeQuestion.picks, readCard(activeQuestion.id).right)
					? VERDICT_RIGHT
					: VERDICT_WRONG,
			);
			break;
		case ACTION_SHOW:
			play.applyQuestionReveal();
			break;
		case ACTION_MARK:
			applyQuestionVerdict(action.outcome);
			break;
		default:
			advance(tablePosition, action, play);
	}
}

function advanceCheckpointRevision(
	tablePosition,
	action,
	{ events, clockExpired },
) {
	if (
		action.type !== ACTION_CLOCK ||
		clockExpired ||
		events.some((event) => event.type === "signal") ||
		tablePosition.activeMs - tablePosition.checkpointMs >= CHECKPOINT_MS
	) {
		tablePosition.revision++;
		tablePosition.checkpointMs = tablePosition.activeMs;
	}
}
