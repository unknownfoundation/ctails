// Bind operations to the owned copy of one table position and its event receipts.
import {
	ACTION_VERDICT,
	ANSWER_MODE_PICK,
	EVENT_ANSWER_SHOWN,
	EVENT_ENDED,
	EVENT_QUESTION_OPENED,
	EVENT_VERDICT,
	PHASE_SHOWN,
	STATE_QUESTION,
	ZONE_STOCK,
} from "../../../consts/game-vocabulary.mjs";
import { buildPositionRandom } from "./deck/random-draws.mjs";
import {
	applyAcceptedResults,
	applyRetainedOpenedPass,
} from "./questions/answer-counts.mjs";
import { selectSampledChoices } from "./questions/choice-sampling.mjs";
import { buildQuestionAttempt } from "./questions/question-ledger.mjs";
import { buildTableReport } from "./table-report.mjs";

const buildQuestionOpening = ({
	tablePosition,
	usesPlaces,
	random,
	shared,
	requirePlace,
	requireCard,
	listQuestionCandidates,
	applyEvent,
}) => {
	const selectQuestion = ({
		id,
		seats,
		boundQuestion,
		selectQuestionChoices,
	}) => {
		let questionId = id,
			choices;
		if (usesPlaces) {
			const opened = buildQuestionAttempt(
				tablePosition.ledger,
				requirePlace(tablePosition, id),
				{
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
			applyRetainedOpenedPass(tablePosition, opened);
			questionId = opened.attempt.questionId;
			choices = opened.attempt.choices;
		} else {
			questionId = tablePosition.flash.slots[id] = boundQuestion;
			choices = selectQuestionChoices(requireCard(questionId));
			tablePosition.asked.push(id);
		}
		return { questionId, choices };
	};
	const applyQuestionOpening = (
		id,
		seats,
		{ mode: answerMode = tablePosition.way, questionId: boundQuestion } = {},
	) => {
		const selectQuestionChoices = (question) =>
			answerMode === ANSWER_MODE_PICK
				? selectSampledChoices(question, random, shared.wrongChoiceCount)
				: [];
		const { questionId, choices } = selectQuestion({
			id,
			seats,
			boundQuestion,
			selectQuestionChoices,
		});
		tablePosition.question = {
			id: questionId,
			seats: [...seats],
			mode: answerMode,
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
		applyEvent(EVENT_QUESTION_OPENED, {
			id: questionId,
			seats: [...seats],
			choices: [...choices],
			...(usesPlaces ? { placeId: id } : { slotId: id }),
		});
	};
	return applyQuestionOpening;
};

const buildZoneOperations = (tablePosition) => {
	const requireZone = (name) => {
		if (name === ZONE_STOCK) return tablePosition.stock;
		if (!Object.hasOwn(tablePosition.zones, name))
			tablePosition.zones[name] = [];
		return tablePosition.zones[name];
	};
	const applyCardMove = ({ id, from, to, options: { index } = {} }) => {
		const source = requireZone(from);
		const i = source.indexOf(id);
		if (i < 0 || from === to || to === ZONE_STOCK)
			throw new Error(`Invalid card move ${id} from ${from} to ${to}`);
		source.splice(i, 1);
		const destination = requireZone(to);
		destination.splice(index ?? destination.length, 0, id);
	};
	return { requireZone, applyCardMove };
};

export const buildTablePlayContext = ({
	seeded,
	usesPlaces,
	isPlaceReady,
	requireCard,
	requirePlace,
	listQuestionCandidates,
	shared,
	game,
	advance,
}) => {
	const buildPlayContext = (tablePosition, events) => {
		const random = buildPositionRandom(tablePosition, seeded);
		const isCardAskable = usesPlaces
			? (id) => isPlaceReady(tablePosition, id)
			: (id) => !Object.hasOwn(tablePosition.flash.slots, id);
		const applyEvent = (type, detail = {}) => events.push({ type, ...detail });
		const { requireZone, applyCardMove } = buildZoneOperations(tablePosition);
		const applyQuestionOpening = buildQuestionOpening({
			tablePosition,
			usesPlaces,
			random,
			shared,
			requirePlace,
			requireCard,
			listQuestionCandidates,
			applyEvent,
		});
		const applyQuestionReveal = (extraPointers = []) => {
			const activeQuestion = tablePosition.question;
			if (activeQuestion.revealed) return;
			const cardRecord = requireCard(activeQuestion.id);
			const pointers = [...new Set([...cardRecord.rests_on, ...extraPointers])];
			activeQuestion.revealed = true;
			tablePosition.answerLeftMs = null;
			// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
			delete tablePosition.answerDeadline;
			tablePosition.phase = PHASE_SHOWN;
			applyEvent(EVENT_ANSWER_SHOWN, {
				area: cardRecord.area,
				id: activeQuestion.id,
				pointers,
			});
		};
		const applyVerdict = (rows) => {
			const activeQuestion = tablePosition.question;
			const cardRecord = requireCard(activeQuestion.id);
			activeQuestion.judged = true;
			const accepted = rows.map((row) => {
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
							suit: cardRecord.suit,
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
				type: EVENT_VERDICT,
				id: activeQuestion.id,
				seatOutcomes: accepted,
				deltas: [],
			};
			events.push(event);
			advance(tablePosition, { type: ACTION_VERDICT, rows: accepted }, api);
			event.deltas = accepted.map((row) => row.delta ?? 0);
		};
		const applyGameEnd = (reason) => {
			if (tablePosition.endReason) throw new Error("Table has ended");
			if (!game.endReasons.includes(reason))
				throw new Error(`Unknown end reason ${reason}`);
			tablePosition.endReason = reason;
			tablePosition.report = buildTableReport({
				tablePosition,
				reason,
				game,
				card: requireCard,
				usesPlaces,
			});
			tablePosition.runningSince = null;
			applyEvent(EVENT_ENDED, { reason, report: tablePosition.report });
		};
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
			askable: isCardAskable,
		};
		return api;
	};
	return buildPlayContext;
};
