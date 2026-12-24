// Bind operations to the owned copy of one table position and its event receipts.
import {
	STATE_QUESTION,
	ANSWERS_ALOUD,
	ANSWERS_PICK,
	PHASE_SHOWN,
} from "../../../consts/game-vocabulary.mjs";
import { buildPositionRandom } from "./deck/random-draws.mjs";
import { selectSampledChoices } from "./questions/choice-sampling.mjs";
import {
	applyRetainedOpenedPass,
	applyAcceptedResults,
} from "./questions/answer-counts.mjs";
import { readCardSuit } from "../../../engine/deck/deck-vocabulary.mjs";
import { buildQuestionAttempt } from "./questions/question-ledger.mjs";
import { buildTableReport } from "./table-report.mjs";

const questionModes = [ANSWERS_PICK, ANSWERS_ALOUD];

export function buildTablePlayContext({
	seeded,
	usesPlaces,
	isPlaceReady,
	requireCard,
	requirePlace,
	listQuestionCandidates,
	ledgerRules,
	shared,
	game,
	advance,
	isUniqueList,
	outcomes,
}) {
	return function buildPlayContext(tablePosition, events) {
		const random = buildPositionRandom(tablePosition, seeded);
		const isCardAskable = usesPlaces
			? (id) => isPlaceReady(tablePosition, id)
			: (id) => !Object.hasOwn(tablePosition.flash.slots, id);
		const applyEvent = (type, detail = {}) => events.push({ type, ...detail });
		const { requireZone, applyCardMove } = buildZoneOperations(tablePosition);
		const applyQuestionOpening = buildQuestionOpening({
			tablePosition,
			usesPlaces,
			requireZone,
			isCardAskable,
			random,
			shared,
			ledgerRules,
			requirePlace,
			requireCard,
			listQuestionCandidates,
			game,
			applyEvent,
			isUniqueList,
		});
		function applyQuestionReveal(extraPointers = []) {
			const activeQuestion = tablePosition.question;
			if (activeQuestion.revealed) return;
			const cardRecord = requireCard(activeQuestion.id);
			const pointers = [...new Set([...cardRecord.rests_on, ...extraPointers])];
			activeQuestion.revealed = true;
			tablePosition.answerLeftMs = null;
			// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
			delete tablePosition.answerDeadline;
			tablePosition.phase = PHASE_SHOWN;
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
				throw new Error(`Invalid verdict for ${activeQuestion.id}`);
			}
			const cardRecord = requireCard(activeQuestion.id);
			activeQuestion.judged = true;
			const accepted = rows.map((row) => {
				if (!outcomes.includes(row.outcome))
					throw new Error(`Unknown outcome ${row.outcome}`);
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
				throw new Error(`Unknown end reason ${reason}`);
			tablePosition.endReason = reason;
			tablePosition.report = buildTableReport({
				table: tablePosition,
				reason,
				game,
				card: requireCard,
				usesPlaces,
				firstPlace: shared.firstPlace,
			});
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
			askable: isCardAskable,
		};
		return api;
	};
}

function buildQuestionOpening({
	tablePosition,
	usesPlaces,
	requireZone,
	isCardAskable,
	random,
	shared,
	ledgerRules,
	requirePlace,
	requireCard,
	listQuestionCandidates,
	game,
	applyEvent,
	isUniqueList,
}) {
	function selectQuestion({ id, seats, boundQuestion, selectQuestionChoices }) {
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
				throw new Error(`No matching Flash question for ${id}`);
			questionId = tablePosition.flash.slots[id] = boundQuestion;
			choices = selectQuestionChoices(requireCard(questionId));
			tablePosition.asked.push(id);
		}
		return { questionId, choices };
	}
	return function applyQuestionOpening(
		id,
		seats,
		{ zone: owner, mode = tablePosition.way, questionId: boundQuestion } = {},
	) {
		if (
			!(questionModes.includes(mode) && isUniqueList(seats) && seats.length) ||
			seats.some(
				(seatId) => !tablePosition.seats.some((row) => row.id === seatId),
			)
		)
			throw new Error("Invalid question mode or seats");
		if (
			tablePosition.question ||
			!requireZone(owner).includes(id) ||
			!((usesPlaces && boundQuestion) || isCardAskable(id))
		)
			throw new Error(`Cannot open ${id}`);
		const selectQuestionChoices = (question) =>
			mode === ANSWERS_PICK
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
	};
}

function buildZoneOperations(tablePosition) {
	const requireZone = (name) => {
		if (name === "stock") return tablePosition.stock;
		if (!Object.hasOwn(tablePosition.zones, name))
			tablePosition.zones[name] = [];
		return tablePosition.zones[name];
	};
	const applyCardMove = ({ id, from, to, options: { index } = {} }) => {
		const source = requireZone(from);
		const i = source.indexOf(id);
		if (i < 0 || from === to || to === "stock")
			throw new Error(`Invalid card move ${id} from ${from} to ${to}`);
		source.splice(i, 1);
		const destination = requireZone(to);
		destination.splice(index ?? destination.length, 0, id);
	};
	return { requireZone, applyCardMove };
}
