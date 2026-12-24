// List and apply the actions of one table position, including cover transitions.
import {
	ACTION_ABANDON,
	ACTION_CLOCK,
	ACTION_CONFIRM,
	ACTION_MARK,
	ACTION_NEXT,
	ACTION_PICK,
	ACTION_SHOW,
	ANSWER_MODE_ALOUD,
	ANSWER_MODE_PICK,
	COVER_ACTIONS,
	COVER_REASON_PAUSE,
	EVENT_ABANDONED,
	EVENT_COVERED,
	EVENT_LATE,
	EVENT_PICKS_CHANGED,
	EVENT_RESUME_REQUIRED,
	EVENT_RESUMED,
	EVENT_SIGNAL,
	VERDICT_LATE,
	VERDICT_RIGHT,
	VERDICT_WRONG,
} from "../../../consts/game-vocabulary.mjs";
import { hasExactPicks } from "./questions/choice-sampling.mjs";
import { listCycleActions } from "./table-cycle.mjs";
import { applyCoverChange, applyElapsedTime } from "./table-time.mjs";

const listQuestionActions = (tablePosition, existingActions) => {
	const activeQuestion = tablePosition.question;
	const actions = [...existingActions];
	if (!activeQuestion || activeQuestion.judged) return actions;
	const fields = { id: activeQuestion.id, seat: activeQuestion.seats[0] };
	if (activeQuestion.mode === ANSWER_MODE_PICK && !activeQuestion.revealed) {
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
	if (activeQuestion.mode === ANSWER_MODE_ALOUD) {
		if (activeQuestion.revealed)
			for (const outcome of [VERDICT_RIGHT, VERDICT_WRONG])
				actions.push({ type: ACTION_MARK, outcome, ...fields });
		else actions.push({ type: ACTION_SHOW, ...fields });
	}
	return actions;
};

const isMatchingAction = (legalAction, action) => {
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
};

const applyTablePress = (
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
) => {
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
			play.applyEvent(EVENT_PICKS_CHANGED, {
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
};

const advanceCheckpointRevision = (
	tablePosition,
	action,
	{ events, clockExpired, checkpointIntervalMs },
) => {
	if (
		action.type !== ACTION_CLOCK ||
		clockExpired ||
		events.some((event) => event.type === EVENT_SIGNAL) ||
		tablePosition.activeMs - tablePosition.checkpointMs >= checkpointIntervalMs
	) {
		tablePosition.revision++;
		tablePosition.checkpointMs = tablePosition.activeMs;
	}
};

export const buildTableActions = ({
	usesPlaces,
	requirePlace,
	isPlaceReady,
	requireCard,
	game,
	buildPlayContext,
	advance,
	checkpointIntervalMs,
}) => {
	const listLegalActions = (tablePosition) => {
		if (!tablePosition || tablePosition.endReason) return [];
		const actions = COVER_ACTIONS.filter((type) =>
			applyCoverChange(
				{ ...tablePosition, covers: [...tablePosition.covers] },
				type,
				tablePosition.runningSince,
			),
		).map((type) => ({ type }));
		// The player must return from an interrupted tab or sleeping device before ending.
		if (
			tablePosition.covers.length === 1 &&
			tablePosition.covers[0] === COVER_REASON_PAUSE
		)
			actions.push({ type: ACTION_ABANDON });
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
	};
	const isAcceptedAction = (previous, action) => {
		return !(
			previous.tableId !== action.tableId ||
			previous.revision !== action.revision ||
			!listLegalActions(previous).some((option) =>
				isMatchingAction(option, action),
			)
		);
	};
	const applyTableAction = (
		previous,
		action,
		{ copyPosition, answerStartsAt },
	) => {
		const reject = { table: previous, events: [] };
		if (!isAcceptedAction(previous, action)) return reject;
		const tablePosition = copyPosition(previous, usesPlaces);
		const events = applyElapsedTime(tablePosition, action.now, answerStartsAt);
		const play = buildPlayContext(tablePosition, events);
		const activeQuestion = tablePosition.question;
		const clockExpired = events.some((event) => event.type === EVENT_LATE);
		const applyQuestionVerdict = (outcome) =>
			play.applyVerdict(
				activeQuestion.seats.map((seat) => ({ seat, outcome })),
			);
		if (clockExpired) {
			activeQuestion.picks = [];
			play.applyQuestionReveal();
			applyQuestionVerdict(VERDICT_LATE);
		}
		if (COVER_ACTIONS.includes(action.type)) {
			applyCoverChange(tablePosition, action.type, action.now);
			const resolveCoverEvent = () => {
				if (!tablePosition.covers.length) {
					return EVENT_RESUMED;
				}
				if (tablePosition.covers.includes(COVER_REASON_PAUSE)) {
					return EVENT_RESUME_REQUIRED;
				}
				return EVENT_COVERED;
			};
			play.applyEvent(resolveCoverEvent(), {
				reasons: [...tablePosition.covers],
			});
		} else if (action.type === ACTION_ABANDON) {
			tablePosition.endReason = ACTION_ABANDON;
			tablePosition.runningSince = null;
			play.applyEvent(EVENT_ABANDONED);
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
		advanceCheckpointRevision(tablePosition, action, {
			events,
			clockExpired,
			checkpointIntervalMs,
		});
		return { table: tablePosition, events };
	};
	return { listLegalActions, applyTableAction };
};

export const buildPositionCopy = (previous, usesPlaces) => {
	if (usesPlaces) {
		const { cardPlaces, ledger, ...rest } = previous;
		return {
			...structuredClone(rest),
			cardPlaces: { ...cardPlaces },
			ledger: { ...ledger },
		};
	}
	return structuredClone(previous);
};
