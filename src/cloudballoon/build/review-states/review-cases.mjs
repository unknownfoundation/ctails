// Review examples come from converted questions that are playable under the current rules.
import { selectCorrectChoices } from "../../features/quiz/quiz.mjs";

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

const calculateLongestChoiceLength = (question) =>
	Math.max(...question.choices.map((choice) => choice.text.length));

const calculateQuestionStemLength = (question) =>
	[question.situation, question.ask].filter(Boolean).join(" ").length;

export const selectReviewCases = ({
	areaFiles,
	offeredAreas,
	parts,
	homePool,
	length,
	report,
}) => {
	const convertedQuestions = new Map(
		areaFiles
			.flatMap(({ questions: areaQuestions }) => areaQuestions)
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
		// A question that was left out leaves its review state without an example, and the report names the state.
		if (!question) {
			report.leftOut.push({
				file: "review-cases.mjs reviewIds",
				id: state,
				followed: [id],
			});
			continue;
		}
		if (playableQuestions.has(id))
			reviewCases[state] = { id, area: question.area };
	}
	for (const [state, required, size] of [
		["longest-single", 1, calculateLongestChoiceLength],
		["longest-pair", 2, calculateLongestChoiceLength],
		["longest-single-stem", 1, calculateQuestionStemLength],
		["longstem", 2, calculateQuestionStemLength],
	]) {
		const candidates = [...playableQuestions.values()].filter(
			(candidateQuestion) =>
				countCorrectChoices(candidateQuestion) === required,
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
};
