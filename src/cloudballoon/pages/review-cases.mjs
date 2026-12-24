// Review examples come from converted questions that are playable under the current rules.
import { selectCorrectChoices } from "./quiz/quiz-page.mjs";

const reviewIds = {
	sentence: "aws-verified-access-application-requests",
	sentencepair: "amazon-ecr/constraint-1#setting",
	facts:
		"amazon-efs/elastic:maximum-read-throughput-regional-general-purpose#type-figure",
	statements: "amazon-fsx/lustre:designed-for#type-figure",
	evidence: "amazon-efs-shared-nfs-service",
	"paired-evidence": "aws-batch/purpose-3#component-to-job",
	"paired-services": "amazon-opensearch-service/use-2#compose",
	sources: "aws-verified-access-application-requests",
};

const countCorrectChoices = (question) => selectCorrectChoices(question).length;

export function selectReviewCases(
	areaFiles,
	offeredAreas,
	parts,
	homePool,
	length,
) {
	const convertedQuestions = new Map(
		areaFiles
			.flatMap(({ questions }) => questions)
			.map((question) => [question.id, question]),
	);
	const playableQuestions = new Map(
		offeredAreas
			.flatMap((id) => parts[id].questions)
			.map((question) => [question.id, question]),
	);
	const reviewCases = {};
	for (const [state, id] of Object.entries(reviewIds)) {
		const question = convertedQuestions.get(id);
		if (!question)
			throw new Error("No review question for " + state + ": " + id);
		if (playableQuestions.has(id))
			reviewCases[state] = { id, area: question.area };
	}
	const measureLongestChoice = (question) =>
		Math.max(...question.choices.map((choice) => choice.text.length));
	const measureQuestionStem = (question) =>
		[question.situation, question.ask].filter(Boolean).join(" ").length;
	for (const [state, required, size] of [
		["longest-single", 1, measureLongestChoice],
		["longest-pair", 2, measureLongestChoice],
		["longest-single-stem", 1, measureQuestionStem],
		["longstem", 2, measureQuestionStem],
	]) {
		const candidates = [...playableQuestions.values()].filter(
			(question) => countCorrectChoices(question) === required,
		);
		if (!candidates.length) continue;
		const question = candidates.reduce((longest, current) =>
			size(current) > size(longest) ? current : longest,
		);
		reviewCases[state] = { id: question.id, area: question.area };
	}
	const reviewPair = [...homePool, ...playableQuestions.values()].find(
		(question) => countCorrectChoices(question) === 2,
	);
	if (reviewPair) {
		reviewCases.picktwo = { id: reviewPair.id, area: reviewPair.area };
	}
	const byKind = [...new Set(homePool.map((question) => question.kind))].map(
		(kind) => homePool.find((question) => question.kind === kind),
	);
	const pair = homePool.find((question) => countCorrectChoices(question) === 2);
	const questions = [
		...new Set([...byKind, ...(pair ? [pair] : []), ...homePool]),
	].slice(0, length);
	return { reviewCases, reviewQuestions: questions };
}
