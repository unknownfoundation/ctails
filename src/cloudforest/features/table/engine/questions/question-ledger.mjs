// An opening spends an opportunity. Its verdict belongs to the answering seat.
import {
	VERDICT_RIGHT,
	VERDICT_WRONG,
	VERDICT_LATE,
} from "../../../../consts/game-vocabulary.mjs";
import { BANDS } from "../../../../engine/deck/deck-vocabulary.mjs";
// Keeping the previous complete pass alongside the current one preserves the last use of every question.
const RETAINED_QUESTION_PASSES = 2;
const VERDICTS = Object.freeze([VERDICT_RIGHT, VERDICT_WRONG, VERDICT_LATE]);

export function requireAdmissibleQuestions(questions, attempts = []) {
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
		attempts: structuredClone(attempts),
		discarded: 0,
	};
}

export function findQuestionCandidates(
	ledger,
	place,
	{ bands, accepts: isAccepted },
) {
	if (ledger.attempts.at(-1)?.outcome === null) return [];
	const isEligible = (question) =>
		isAccepted ? isAccepted(question, place) : question.area === place.caption;
	const available = findNextQuestions(ledger).filter(isEligible);
	return findNearestBandQuestions(available, place, bands);
}

export function applyQuestionBinding(table, id, random) {
	const { ledger, cardQuestions, previouslyAnswered } = table;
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
		table.cardPlaces[id],
		table.rules.game.answerBandsByType,
	);
	const unansweredQuestions = nearest.filter(
		(question) => !previouslyAnswered.includes(question.id),
	);
	const pool = unansweredQuestions.length ? unansweredQuestions : nearest;
	cardQuestions[id] = pool[Math.floor(random() * pool.length)].id;
}

export function buildQuestionAttempt(ledger, place, options) {
	const { seat, random, choices, answered = new Set() } = options;
	const candidates =
		options.candidates ?? findQuestionCandidates(ledger, place, options);
	if (!candidates.length) return null;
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
		choices: choices?.(question, random) ?? [],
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
			discarded: (ledger.discarded ?? 0) + dropped,
			attempts: [...ledger.attempts.slice(dropped), attempt],
		},
	};
}

export function applyQuestionVerdict(ledger, outcome) {
	const attempt = ledger.attempts.at(-1);
	if (!attempt || attempt.outcome !== null || !VERDICTS.includes(outcome))
		throw new Error(`No open attempt for verdict ${outcome}`);
	return {
		...ledger,
		attempts: [...ledger.attempts.slice(0, -1), { ...attempt, outcome }],
	};
}

export function requireValidQuestionLedger(
	ledger,
	fail,
	{ boundAtDraw: isBoundAtDraw = false } = {},
) {
	try {
		requireAdmissibleQuestions(Object.values(ledger.questions));
	} catch (error) {
		fail("question evidence", "independent questions", error.message);
	}
	const counts = new Map(Object.keys(ledger.questions).map((id) => [id, 0]));
	const discarded = ledger.discarded ?? 0;
	if (
		!Number.isSafeInteger(discarded) ||
		discarded < 0 ||
		discarded % counts.size !== 0 ||
		ledger.attempts.length > counts.size * RETAINED_QUESTION_PASSES ||
		(discarded && ledger.attempts.length <= counts.size)
	) {
		fail("retained passes", "at most two consecutive passes", discarded);
	}
	let remaining = counts.size,
		pass = 0;
	for (const [index, attempt] of ledger.attempts.entries()) {
		const { questionId, outcome } = attempt;
		if (!counts.has(questionId))
			fail("question supply", "a selected question", questionId);
		if (!isBoundAtDraw && counts.get(questionId) !== pass)
			fail("fresh-first", "each question once per pass", questionId);
		if (
			outcome === null
				? index !== ledger.attempts.length - 1
				: !VERDICTS.includes(outcome)
		) {
			fail("verdict", "ordered accepted verdict", questionId);
		}
		counts.set(questionId, pass + 1);
		if (--remaining === 0) {
			remaining = counts.size;
			pass++;
		}
	}
}

function buildAttemptsByQuestion(attempts) {
	const byQuestion = new Map();
	for (const attempt of attempts) {
		const prior = byQuestion.get(attempt.questionId) ?? [];
		prior.push(attempt);
		byQuestion.set(attempt.questionId, prior);
	}
	return byQuestion;
}

// Each pass spends every question once before any question can return.
function findNextQuestions(ledger) {
	const asked = buildAttemptsByQuestion(ledger.attempts);
	const questions = Object.values(ledger.questions);
	const count = (question) => asked.get(question.id)?.length ?? 0;
	const minimum = Math.min(...questions.map(count));
	return questions.filter((question) => count(question) === minimum);
}

function findNearestBandQuestions(available, place, bands) {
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
}
