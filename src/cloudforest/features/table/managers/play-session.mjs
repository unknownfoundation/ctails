// A live turn keeps its checkpoint and browser events in order.
import {
	VERDICT_RIGHT,
	ACTION_HIDE,
	ACTION_VISIBLE,
	ACTION_CLOCK,
	ACTION_PICK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
} from "../../../consts/game-vocabulary.mjs";

export const answerPresses = new Set([
	ACTION_PICK,
	ACTION_CONFIRM,
	ACTION_SHOW,
	ACTION_MARK,
]);

function isCurrentPress(
	action,
	token,
	{ position, actionRevision, isRevisionRequired },
) {
	if (!token || token.tableId !== position?.tableId) return false;
	return (
		!isRevisionRequired ||
		token.revision === position.revision ||
		(answerPresses.has(action.type) &&
			token.revision >= actionRevision &&
			token.revision < position.revision)
	);
}

export function buildPlaySession({
	engine,
	keeper,
	preferences,
	answerHistory,
	areaOf,
	now,
	opening,
	paint,
}) {
	let position = null;
	let pending = Promise.resolve();
	let answerStartsAt;
	let actionRevision;

	function run(operation) {
		const result = pending.then(operation);
		pending = result.catch(() => undefined);
		return result;
	}

	async function show(result, action) {
		position = result.table;
		if (
			action !== ACTION_CLOCK ||
			result.events.some(
				(event) => event.type === "timeUp" || event.type === "newerTableFound",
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
	}

	function start(draft) {
		return run(async () => {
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
			const saveSettings = (table) =>
				preferences?.save({ ...draft, areas: table.areas }, table.tableId);
			const result = await keeper.start({
				engine,
				draft,
				inputs,
				accepted: saveSettings,
			});
			return show(result);
		});
	}

	function loadPlayCheckpoint(check, expected) {
		return run(async () => {
			const result = await keeper.loadPlayCheckpoint(check, expected);
			return result.changed ? result : show(result);
		});
	}

	function applyAcceptedEvents(events) {
		for (const event of events) {
			if (
				event.type === "verdict" &&
				event.seatOutcomes.some((row) => row.outcome === VERDICT_RIGHT)
			) {
				answerHistory?.saveAnsweredId(areaOf(event.id), event.id);
			}
			if (event.type === "abandoned")
				preferences?.clearTableSettings(position.tableId);
		}
	}

	function applyAction(action, token, isRevisionRequired) {
		if (
			action.type === ACTION_CLOCK &&
			position?.question &&
			!position.question.revealed &&
			answerStartsAt === undefined
		)
			return Promise.resolve();
		const instant = now();
		return run(async () => {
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
	}

	function applyPlayAction(action, token = position) {
		return applyAction(action, token, true);
	}

	function applyVisibility(hidden) {
		// An external edge applies to the table even if a queued move has advanced it.
		return applyAction(
			{ type: hidden ? ACTION_HIDE : ACTION_VISIBLE },
			position,
			false,
		);
	}

	function clearPlaySession() {
		return run(() =>
			keeper.clearTableCheckpoint(position?.endReason ? null : position, () =>
				preferences?.clearTableSettings(position?.tableId),
			),
		);
	}

	function applyQuestionShown(shown) {
		if (
			position?.tableId === shown.tableId &&
			position.question?.id === shown.question?.id &&
			position.question &&
			!position.question.revealed &&
			!position.covers.length
		)
			answerStartsAt ??= now();
	}

	return {
		applyQuestionShown,
		start,
		loadPlayCheckpoint,
		applyPlayAction,
		applyVisibility,
		clearPlaySession,
		get table() {
			return position;
		},
		actions: function listActions() {
			return engine.listLegalActions(position);
		},
	};
}
