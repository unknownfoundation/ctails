// An opening spends an opportunity. Its verdict belongs to the answering seat.

import { BANDS } from "../../../../consts/deck-vocabulary.mjs";

// Keeping the previous complete pass alongside the current one preserves the last use of every question.
const RETAINED_QUESTION_PASSES = 2;

const buildAttemptsByQuestion = (attempts) => {
	const byQuestion = new Map();
	for (const attempt of attempts) {
		const prior = byQuestion.get(attempt.questionId) ?? [];
		prior.push(attempt);
		byQuestion.set(attempt.questionId, prior);
	}
	return byQuestion;
};

// Each pass spends every question once before any question can return.
const findNextQuestions = (ledger) => {
	const asked = buildAttemptsByQuestion(ledger.attempts);
	const questions = Object.values(ledger.questions);
	const count = (question) => asked.get(question.id)?.length ?? 0;
	const minimum = Math.min(...questions.map(count));
	return questions.filter((question) => count(question) === minimum);
};

const findNearestBandQuestions = (available, place, bands) => {
	const [lowBand, middleBand] = BANDS;
	const configured = bands[place.type];
	const isPrintedNumberRule =
		place.printedBand &&
		configured.every((band) => band === lowBand || band === middleBand);
	const requested =
		isPrintedNumberRule && configured.includes(place.printedBand)
			? place.printedBand
			: BANDS.findLast((band) => configured.includes(band));
	const requestedIndex = BANDS.indexOf(requested);
	const nearestBands = [
		...BANDS.slice(0, requestedIndex + 1).reverse(),
		...BANDS.slice(requestedIndex + 1),
	];
	for (const band of nearestBands) {
		const matches = available.filter((question) => question.band === band);
		if (matches.length) return matches;
	}
	return [];
};

export const requireAdmissibleQuestions = (questions) => {
	const ids = new Set();
	const evidence = new Set();
	for (const { id, rests_on: pointers } of questions) {
		if (!id || ids.has(id))
			throw new Error(`Question ID is missing or repeated: ${id}`);
		if (
			!pointers?.length ||
			pointers.some((pointer) => !pointer || evidence.has(pointer)) ||
			new Set(pointers).size !== pointers.length
		)
			throw new Error(`Question evidence is missing or shared: ${id}`);
		ids.add(id);
		for (const pointer of pointers) evidence.add(pointer);
	}
	return {
		questions: Object.fromEntries(
			questions.map((question) => [question.id, structuredClone(question)]),
		),
		attempts: [],
		discarded: 0,
	};
};

export const findQuestionCandidates = (
	ledger,
	place,
	{ bands, accepts: isAccepted },
) => {
	const available = findNextQuestions(ledger).filter((question) =>
		isAccepted(question, place),
	);
	return findNearestBandQuestions(available, place, bands);
};

export const applyQuestionBinding = (tablePosition, id, random) => {
	const { ledger, cardQuestions, previouslyAnswered } = tablePosition;
	const questions = Object.values(ledger.questions);
	const uses = new Map(questions.map(({ id: questionId }) => [questionId, 0]));
	for (const attempt of ledger.attempts)
		uses.set(attempt.questionId, uses.get(attempt.questionId) + 1);
	for (const bound of Object.values(cardQuestions))
		uses.set(bound, uses.get(bound) + 1);
	const minimum = Math.min(...uses.values());
	const available = questions.filter(
		(question) => uses.get(question.id) === minimum,
	);
	const nearest = findNearestBandQuestions(
		available,
		tablePosition.cardPlaces[id],
		tablePosition.rules.game.answerBandsByType,
	);
	const unansweredQuestions = nearest.filter(
		(question) => !previouslyAnswered.includes(question.id),
	);
	const pool = unansweredQuestions.length ? unansweredQuestions : nearest;
	cardQuestions[id] = pool[Math.floor(random() * pool.length)].id;
};

export const buildQuestionAttempt = (ledger, place, options) => {
	const { seat, random, choices, answered, candidates } = options;
	const isFresh = !(
		ledger.discarded > 0 ||
		ledger.attempts.some(
			(earlierAttempt) => earlierAttempt.questionId === candidates[0].id,
		)
	);
	const unfamiliar = isFresh
		? candidates.filter(
				(candidateQuestion) => !answered.has(candidateQuestion.id),
			)
		: [];
	const pool = unfamiliar.length ? unfamiliar : candidates;
	const lastAsked = new Map(
		ledger.attempts.map(({ questionId }, index) => [questionId, index]),
	);
	const question = isFresh
		? pool[Math.floor(random() * pool.length)]
		: pool.reduce((oldest, candidateQuestion) =>
				lastAsked.get(candidateQuestion.id) < lastAsked.get(oldest.id)
					? candidateQuestion
					: oldest,
			);
	const attempt = {
		questionId: question.id,
		placeId: place.id,
		seat,
		choices: choices(question, random),
		outcome: null,
	};
	const passSize = Object.keys(ledger.questions).length;
	const dropped =
		ledger.attempts.length === passSize * RETAINED_QUESTION_PASSES
			? passSize
			: 0;
	return {
		attempt,
		ledger: {
			...ledger,
			discarded: ledger.discarded + dropped,
			attempts: [...ledger.attempts.slice(dropped), attempt],
		},
	};
};

export const applyQuestionVerdict = (ledger, outcome) => {
	const attempt = ledger.attempts.at(-1);
	return {
		...ledger,
		attempts: [...ledger.attempts.slice(0, -1), { ...attempt, outcome }],
	};
};
