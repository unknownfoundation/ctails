import { compareText } from "../../../../shared/compare-text.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
// Draws a sitting from area histories and shuffles its questions and choices with one random stream.

const BANDS = Object.freeze(["low", "middle", "court", "ace"]);
const DIFFICULTIES = Object.freeze(["recognise", "explain"]);

function buildShuffledValues(values, random) {
	const result = [...values];
	for (let end = result.length - 1; end > 0; end--) {
		const index = Math.floor(random() * (end + 1));
		[result[end], result[index]] = [result[index], result[end]];
	}
	return result;
}

export function buildShuffledChoiceOrders(questions, random) {
	return Object.fromEntries(
		questions.map((question) => [
			question.id,
			buildShuffledValues(
				question.choices.map((choice) => choice.id),
				random,
			),
		]),
	);
}

function buildAreaHistory(
	area,
	{ history, previous: previousSittingIds, random },
) {
	const byId = new Map();
	for (const question of area.questions) {
		if (!BANDS.includes(question.band))
			throw new Error(`${question.id}: unknown band ${question.band}`);
		if (!DIFFICULTIES.includes(question.difficulty))
			throw new Error(
				`${question.id}: unknown difficulty ${question.difficulty}`,
			);
		byId.set(question.id, question);
	}
	const answered = new Set(history.filter((id) => byId.has(id)));
	const hasRestarted = byId.size > 0 && answered.size === byId.size;
	if (hasRestarted) answered.clear();
	const recent = new Set(previousSittingIds.filter((id) => byId.has(id)));
	const fresh = [...byId.keys()]
		.filter((id) => !(answered.has(id) || recent.has(id)))
		.sort(compareText)
		.map((id) => ({ question: byId.get(id), key: random() }));
	const oldestQuestions = [...answered]
		.filter((id) => !recent.has(id))
		.map((id) => byId.get(id));
	// Only the preceding sitting is withheld until the other questions have been used.
	const previousSittingQuestions = [...recent].map((id) => byId.get(id));
	return {
		id: area.id,
		fresh,
		hasRestarted,
		oldestQuestions,
		previousSittingQuestions,
		slots: 0,
		quota: 0,
	};
}

function compareLayers(first, second) {
	const left = first.question,
		right = second.question;
	return (
		BANDS.indexOf(left.band) - BANDS.indexOf(right.band) ||
		DIFFICULTIES.indexOf(left.difficulty) -
			DIFFICULTIES.indexOf(right.difficulty) ||
		left.groupPosition - right.groupPosition ||
		compareText(left.services[0] ?? "", right.services[0] ?? "") ||
		first.key - second.key ||
		compareText(left.id, right.id)
	);
}

function selectAreaQuestions(area, length, random) {
	const count = Math.min(length, area.fresh.length);
	const candidates = area.fresh.sort(compareLayers);
	const questions = [];
	if (count) {
		const stride = candidates.length / count;
		const start = random();
		for (let index = 0; index < count; index++) {
			questions.push(candidates[Math.floor((start + index) * stride)].question);
		}
	}
	return questions.concat(
		[...area.oldestQuestions, ...area.previousSittingQuestions].slice(
			0,
			length - count,
		),
	);
}

// The first eligible area with the fewest slots wins. The caller supplies them in seeded tie order.
function applyAreaAllocation({ areas, length, available, award }) {
	for (let slot = 0; slot < length; slot++) {
		let next = null;
		for (const area of areas) {
			if (available(area) && (!next || area.slots < next.slots)) next = area;
		}
		if (!next) break;
		next.slots++;
		award(next);
	}
}

const countUses = (counts, id) => counts.get(id) ?? 0;
const countUse = (counts, id) => counts.set(id, countUses(counts, id) + 1);
const countBusiestServiceUses = (counts, services) =>
	Math.max(0, ...services.map((id) => countUses(counts, id)));

function compareCandidates({ left, right, deficits, groups, services }) {
	const first = left.question,
		second = right.question;
	return (
		deficits.get(second.band) - deficits.get(first.band) ||
		BANDS.indexOf(first.band) - BANDS.indexOf(second.band) ||
		countUses(groups, first.group) - countUses(groups, second.group) ||
		countBusiestServiceUses(services, first.services) -
			countBusiestServiceUses(services, second.services) ||
		left.key - right.key ||
		compareText(first.id, second.id)
	);
}

function calculateBandDeficits(areas, length) {
	// Scale every deficit by the same union size to keep exact ties exact.
	const deficits = new Map(BANDS.map((band) => [band, 0]));
	let total = 0;
	for (const area of areas) {
		for (const question of [
			...area.fresh.map((candidate) => candidate.question),
			...area.oldestQuestions,
			...area.previousSittingQuestions,
		]) {
			deficits.set(question.band, deficits.get(question.band) + length);
			total++;
		}
	}
	return { deficits, total };
}

function selectStratifiedQuestions(areas, deficits, total) {
	const groups = new Map(),
		services = new Map();
	const questions = [];
	while (true) {
		const area = areas.reduce((bestArea, candidate) =>
			candidate.quota > bestArea.quota ? candidate : bestArea,
		);
		if (!area.quota) break;
		let best = 0;
		for (let index = 1; index < area.fresh.length; index++) {
			if (
				compareCandidates({
					left: area.fresh[index],
					right: area.fresh[best],
					deficits,
					groups,
					services,
				}) < 0
			)
				best = index;
		}
		const [{ question }] = area.fresh.splice(best, 1);
		questions.push(question);
		area.quota--;
		countUse(groups, question.group);
		for (const service of new Set(question.services))
			countUse(services, service);
		deficits.set(question.band, deficits.get(question.band) - total);
	}
	return questions;
}

function selectAllAreaQuestions(areas, length, areaTieBreaks) {
	const priority = [...areas].sort(
		(left, right) => areaTieBreaks.get(left.id) - areaTieBreaks.get(right.id),
	);
	applyAreaAllocation({
		areas: priority,
		length,
		available: (area) => area.quota < area.fresh.length,
		award: (area) => area.quota++,
	});
	const { deficits, total } = calculateBandDeficits(areas, length);
	const questions = selectStratifiedQuestions(areas, deficits, total);
	applyAreaAllocation({
		areas: priority,
		length: length - questions.length,
		available: (area) => area.oldestQuestions.length,
		award: (area) => questions.push(area.oldestQuestions.shift()),
	});
	applyAreaAllocation({
		areas: priority,
		length: length - questions.length,
		available: (area) => area.previousSittingQuestions.length,
		award: (area) => questions.push(area.previousSittingQuestions.shift()),
	});
	return questions;
}

export function drawQuestions({
	areas,
	scope,
	length,
	histories = {},
	previous: previousSittingIds = [],
	areaOrder,
	seed,
	seeded,
	random = seeded(seed),
}) {
	const byArea = new Map(areas.map((area) => [area.id, area]));
	const requested = scope === ALL_AREAS_SCOPE ? areaOrder : [scope];
	const selected = requested.map((id) => {
		const area = byArea.get(id);
		if (!area) throw new Error(`Missing area part ${id}`);
		return area;
	});
	const capacity = selected.reduce(
		(sum, area) => sum + area.questions.length,
		0,
	);
	if (!Number.isInteger(length) || length < 0 || length > capacity)
		throw new Error(`Invalid draw length ${length}`);
	if (!length) return { questions: [], choiceOrders: {}, areasRestarted: [] };
	const areaTieBreaks = new Map();
	if (scope === ALL_AREAS_SCOPE)
		for (const area of selected) areaTieBreaks.set(area.id, random());
	const parts = selected.map((area) =>
		buildAreaHistory(area, {
			history: histories[area.id] ?? [],
			previous: previousSittingIds,
			random,
		}),
	);
	const membership =
		scope === ALL_AREAS_SCOPE
			? selectAllAreaQuestions(parts, length, areaTieBreaks)
			: selectAreaQuestions(parts[0], length, random);
	const questions = buildShuffledValues(membership, random);
	return {
		questions,
		choiceOrders: buildShuffledChoiceOrders(questions, random),
		areasRestarted: parts
			.filter((area) => area.hasRestarted)
			.map((area) => area.id),
	};
}
