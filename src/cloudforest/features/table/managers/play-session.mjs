// A live turn keeps its checkpoint and browser events in order.
import { VERDICT_RIGHT } from "../../../engine/game-vocabulary.mjs";
// Serialize accepted table actions and apply each store's event at the live entry point.

export const ANSWER_PRESSES = new Set(["pick", "confirm", "show", "mark"]);

export function playSession({
	engine,
	keeper,
	preferences,
	history,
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
		pending = result.catch(() => {});
		return result;
	}

	async function show(result, action) {
		position = result.table;
		if (
			action !== "clock" ||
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
					return history?.histories(areas);
				},
			};
			const keepSettings = (table) =>
				preferences?.commit({ ...draft, areas: table.areas }, table.tableId);
			const result = await keeper.start(engine, draft, inputs, keepSettings);
			return show(result);
		});
	}

	function restore(check, expected) {
		return run(async () => {
			const result = await keeper.restore(check, expected);
			return result.changed ? result : show(result);
		});
	}

	function applyAcceptedEvents(events) {
		for (const event of events) {
			if (
				event.type === "verdict" &&
				event.seatOutcomes.some((row) => row.outcome === VERDICT_RIGHT)
			) {
				history?.add(areaOf(event.id), event.id);
			}
			if (event.type === "abandoned") preferences?.reset(position.tableId);
		}
	}

	function isCurrentPress(action, token, isRevisionRequired) {
		if (!token || token.tableId !== position?.tableId) return false;
		return (
			!isRevisionRequired ||
			token.revision === position.revision ||
			(ANSWER_PRESSES.has(action.type) &&
				token.revision >= actionRevision &&
				token.revision < position.revision)
		);
	}

	function dispatch(action, token, isRevisionRequired) {
		if (
			action.type === "clock" &&
			position?.question &&
			!position.question.revealed &&
			answerStartsAt === undefined
		)
			return Promise.resolve();
		const instant = now();
		return run(async () => {
			if (!isCurrentPress(action, token, isRevisionRequired)) return;
			const result = await keeper.commit(position, () => {
				const next = engine.step(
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

	function send(action, token = position) {
		return dispatch(action, token, true);
	}

	function applyVisibility(hidden) {
		// An external edge applies to the table even if a queued move has advanced it.
		return dispatch({ type: hidden ? "hide" : "visible" }, position, false);
	}

	function returnHome() {
		return run(() =>
			keeper.home(position?.endReason ? null : position, () =>
				preferences?.reset(position?.tableId),
			),
		);
	}

	function recordQuestionShown(shown) {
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
		questionShown: recordQuestionShown,
		start,
		restore,
		send,
		visibility: applyVisibility,
		home: returnHome,
		get table() {
			return position;
		},
		actions: function listActions() {
			return engine.legalActions(position);
		},
	};
}
