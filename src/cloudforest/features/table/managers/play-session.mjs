// A live turn keeps its checkpoint and browser events in order.
import {
	ACTION_CLOCK,
	ACTION_CONFIRM,
	ACTION_HIDE,
	ACTION_MARK,
	ACTION_PICK,
	ACTION_SHOW,
	ACTION_VISIBLE,
	EVENT_ABANDONED,
	EVENT_LATE,
	EVENT_NEWER_TABLE_FOUND,
	EVENT_VERDICT,
	VERDICT_RIGHT,
} from "../../../consts/game-vocabulary.mjs";

export const answerPresses = new Set([
	ACTION_PICK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
]);

const isCurrentPress = (
	action,
	token,
	{ position, actionRevision, isRevisionRequired },
) => {
	if (!token || token.tableId !== position?.tableId) return false;
	return (
		!isRevisionRequired ||
		token.revision === position.revision ||
		(answerPresses.has(action.type) &&
			token.revision >= actionRevision &&
			token.revision < position.revision)
	);
};

export const buildPlaySession = ({
	engine,
	keeper,
	preferences,
	answerHistory,
	areaOf,
	now,
	opening,
	paint,
}) => {
	let position = null;
	let pending = Promise.resolve();
	let answerStartsAt;
	let actionRevision;

	const applyQueuedSessionOperation = (operation) => {
		const result = pending.then(operation);
		pending = result.catch(() => undefined);
		return result;
	};

	const show = async (result, action) => {
		position = result.table;
		if (
			action !== ACTION_CLOCK ||
			result.events.some(
				({ type }) => type === EVENT_LATE || type === EVENT_NEWER_TABLE_FOUND,
			)
		) {
			actionRevision = position?.revision;
		}
		if (
			!position?.question ||
			position.question.revealed ||
			position.covers.length
		)
			answerStartsAt = undefined;
		await paint(position, result.events, action);
		return result;
	};

	const start = (draft) => {
		return applyQueuedSessionOperation(async () => {
			const areas = engine.areas.filter(
				(id) => draft.areas === undefined || draft.areas.includes(id),
			);
			const inputs = {
				...opening(),
				get now() {
					return now();
				},
				get histories() {
					return answerHistory?.histories(areas);
				},
			};
			const applyAcceptedSettings = (tablePosition) =>
				preferences?.save(
					{ ...draft, areas: tablePosition.areas },
					tablePosition.tableId,
				);
			const result = await keeper.saveOpeningCheckpoint({
				start: () => engine.start(draft, inputs),
				accepted: applyAcceptedSettings,
			});
			return show(result);
		});
	};

	const applyPlayCheckpoint = (check, expected) => {
		return applyQueuedSessionOperation(async () => {
			const result = await keeper.loadPlayCheckpoint(check, expected);
			return result.changed ? result : show(result);
		});
	};

	const applyAcceptedEvents = (events) => {
		for (const event of events) {
			if (
				event.type === EVENT_VERDICT &&
				event.seatOutcomes.some((row) => row.outcome === VERDICT_RIGHT)
			) {
				answerHistory?.saveAnsweredId(areaOf(event.id), event.id);
			}
			if (event.type === EVENT_ABANDONED)
				preferences?.clearTableSettings(position.tableId);
		}
	};

	const applyAction = (action, token, isRevisionRequired) => {
		if (
			action.type === ACTION_CLOCK &&
			position?.question &&
			!position.question.revealed &&
			answerStartsAt === undefined
		)
			return Promise.resolve();
		const instant = now();
		return applyQueuedSessionOperation(async () => {
			if (
				!isCurrentPress(action, token, {
					position,
					actionRevision,
					isRevisionRequired,
				})
			)
				return;
			const result = await keeper.saveCheckpointTransition(position, () => {
				const next = engine.applyTableAction(
					position,
					{
						...action,
						tableId: position.tableId,
						revision: position.revision,
						now: instant,
					},
					answerStartsAt ?? instant,
				);
				applyAcceptedEvents(next.events);
				return next;
			});
			if (result.table === position) return;
			return show(result, action.type);
		});
	};

	const applyPlayAction = (action, token = position) => {
		return applyAction(action, token, true);
	};

	const applyVisibility = (hidden) => {
		// An external edge applies to the table even if a queued move has advanced it.
		return applyAction(
			{ type: hidden ? ACTION_HIDE : ACTION_VISIBLE },
			position,
			false,
		);
	};

	const clearPlaySession = () => {
		return applyQueuedSessionOperation(() =>
			keeper.clearTableCheckpoint(position?.endReason ? null : position, () =>
				preferences?.clearTableSettings(position?.tableId),
			),
		);
	};

	const applyQuestionShown = (shown) => {
		if (
			position?.tableId === shown.tableId &&
			position.question?.id === shown.question?.id &&
			position.question &&
			!position.question.revealed &&
			!position.covers.length
		)
			answerStartsAt ??= now();
	};

	const listActions = () => engine.listLegalActions(position);

	return {
		applyQuestionShown,
		start,
		applyPlayCheckpoint,
		applyPlayAction,
		applyVisibility,
		clearPlaySession,
		get table() {
			return position;
		},
		actions: listActions,
	};
};
