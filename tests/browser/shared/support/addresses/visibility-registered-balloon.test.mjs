// The readiness of a registered Cloud Balloon state is judged at the width its address asks for.

import { reachedState } from "./registered.mjs";

import {
	painted,
	inDocument,
	buildForestAt,
} from "./fixtures/registered-visibility-fixture.mjs";
import { registerBalloonStateCases } from "./register-balloon-state-cases.mjs";
import { registerBalloonVerdictAndForestEndCases } from "./register-balloon-verdict-and-forest-end-cases.mjs";

const MISSING_POSITION_LENGTH_QUESTION_PATTERN =
	/missing position or length in question.counter/;

const forestAt = buildForestAt(reachedState);

const BALLOON_REVIEW =
	"cloudballoon/index.html?screen=question&question-number=5&quiz-length=12";

const FOREST_END = "cloudforest/index.html?screen=end&game=last-card&seats=3";

const SOURCES_REVIEW = { id: "aws-verified-access-application-requests" };

const PAIRED_REVIEW_IDS = {
	"two-answers": "aws-amplify/use-2#component-to-job",
	"longest-two-answers": "amazon-ecr/constraint-1#setting",
	"longest-two-answer-question": "amazon-data-firehose/use-1#compose",
	"paired-evidence": "aws-batch/purpose-3#component-to-job",
	evidence: "amazon-efs-shared-nfs-service",
};

const PAIRED_VERDICT_DESTINATIONS = {
	"paired-evidence": [
		"../cloudsoup/compute/aws-batch/index.html",
		"https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html",
		"../cloudsoup/compute/aws-batch/index.html",
		"https://docs.aws.amazon.com/batch/latest/userguide/batch_components.html",
	],
	evidence: [
		"../cloudsoup/storage/amazon-efs/index.html",
		"https://docs.aws.amazon.com/efs/latest/ug/whatisefs.html",
	],
};

const SOURCES_DESTINATIONS = [
	"../cloudsoup/networking/aws-verified-access/index.html",
	"https://docs.aws.amazon.com/verified-access/latest/ug/what-is-verified-access.html",
];

const balloonAt = (
	address,
	{
		world: { state = "question", steps = "12" } = {},
		elements = {},
		reading = false,
		counterPattern = "Question {n} of {m}",
		reviewCases = { question: { id: "review-question" } },
		expectedError,
	} = {},
) => {
	const catalogue = { review: { length: 8, misses: [1, 4, 6] }, reviewCases };
	const words = { "question.counter": counterPattern };
	const world = {
		classList: { contains: (name) => name === "settled" },
		dataset: { state },
		style: { getPropertyValue: (key) => (key === "--steps" ? steps : "") },
	};
	return inDocument(
		reachedState,
		{
			elements: {
				".world": world,
				"#catalogue": { textContent: JSON.stringify(catalogue) },
				"#script-words": { textContent: JSON.stringify(words) },
				...elements,
			},
			documentElement: {
				classList: {
					contains: (value) => value === "script-not-ready" && reading,
				},
			},
			expectedError,
		},
		{ product: "cloudballoon", address, phone: true },
	);
};

const reachedBalloon = ({
	counter = "Question 5 of 12",
	question = "review-question",
	choices = 3,
	verdict = false,
	timer = true,
	stem = "Which service fits?",
	address = BALLOON_REVIEW,
	world = {},
	counterPattern,
	expectedError,
} = {}) => {
	const card = {
		classList: { contains: (state) => state === "has-verdict" && verdict },
		dataset: { question },
		querySelector: (selector) =>
			({
				".stem": { textContent: stem },
				".counter": { textContent: counter },
				".timer:not([hidden])": timer ? painted : null,
			})[selector],
		querySelectorAll: (selector) =>
			selector === ".choice" ? Array(choices).fill({}) : [],
	};
	return balloonAt(address, {
		world,
		counterPattern,
		expectedError,
		elements: { ".question.is-current[data-question]": card },
	});
};

const balloonPickAt = (
	state,
	{ partial = false, chosen = 2, disabled = false, confirm = true } = {},
) => {
	const counter =
		state === "two-answers" ? "Question 6 of 8" : "Question 3 of 8";
	const question = PAIRED_REVIEW_IDS[state];
	const card = {
		classList: { contains: () => false },
		dataset: { question },
		querySelector: (selector) =>
			({
				".stem": { textContent: "Which two services fit?" },
				".counter": { textContent: counter },
				".timer:not([hidden])": painted,
				".confirm-two:not([hidden])": confirm
					? { getAttribute: () => String(disabled) }
					: null,
			})[selector],
		querySelectorAll: (selector) =>
			({
				".choice[data-state=picked]": Array(chosen).fill({}),
				".choice": Array(4).fill({}),
			})[selector] ?? [],
	};
	const address =
		"cloudballoon/index.html?screen=question&state=picked&example=" +
		state +
		(partial ? "&answers-picked=1" : "");
	return balloonAt(address, {
		world: { steps: "8" },
		reviewCases: { [state]: { id: question } },
		elements: { ".question.is-current[data-question]": card },
	});
};

const balloonVerdictAt = ({
	state = "paired-evidence",
	verdict = "right",
	answerOpen = true,
	plate = true,
	sourceMarker = true,
	ariaMarker = true,
	counter = "Question 3 of 8",
	outcome = `is-${verdict}`,
	question = PAIRED_REVIEW_IDS[state] ?? "review-pair",
	reviewCases = { [state]: { id: question } },
	destinations = PAIRED_VERDICT_DESTINATIONS[state] ?? ["/soup.html"],
} = {}) => {
	const card = {
		classList: { contains: (name) => ["has-verdict", outcome].includes(name) },
		dataset: { question },
		querySelector: (selector) =>
			({
				".stem": { textContent: "Which services fit?" },
				".counter": { textContent: counter },
				".answer": { open: answerOpen },
			})[selector],
		querySelectorAll: (selector) => {
			if (selector === ".choices > li > .choice-explanation > .choice-say")
				return Array(plate ? 4 : 0).fill({});
			if (selector.endsWith(".source-link:not([data-web-search])"))
				return destinations.map((href) => ({
					getAttribute: (key) => (key === "href" ? href : null),
					hasAttribute: (name) =>
						({ "data-stands-on": sourceMarker, "data-field-aria": ariaMarker })[
							name
						] ?? false,
				}));
			if (selector === ".choice") return Array(4).fill({});
			return [];
		},
	};
	const result = ["evidence", "long-wrong-answer"].includes(state)
		? "wrong"
		: "right";
	const query = new URLSearchParams({ screen: "question", state: result });
	if (state === "late") query.set("state", "time-up");
	else if (state !== "right") query.set("example", state);
	const address = `cloudballoon/index.html?${query}`;
	const phase = verdict === "late" ? "wrong" : verdict;
	return balloonAt(address, {
		world: { steps: "8", state: phase },
		reviewCases,
		elements: { ".question.is-current[data-question]": card },
	});
};

const reachedForestEnd = ({
	game = "last-card",
	places = ["1", "2", "2"],
	score = "0",
	right = "2",
	address = FOREST_END,
} = {}) => {
	const rows = places.map((place) => ({
		dataset: { place, score, right },
		querySelector: () => ({ textContent: "A player" }),
	}));
	return forestAt(address, {
		screen: "end",
		elements: {
			"#end": { dataset: { game } },
			"#end-again": painted,
			"#end-other": painted,
		},
		list: { "#end .end-seat": rows },
	});
};

registerBalloonStateCases({
	reachedBalloon,
	missingPositionLengthQuestionPattern:
		MISSING_POSITION_LENGTH_QUESTION_PATTERN,
	balloonAt,
});

registerBalloonVerdictAndForestEndCases({
	balloonPickAt,
	balloonVerdictAt,
	pairedVerdictDestinations: PAIRED_VERDICT_DESTINATIONS,
	sourcesReview: SOURCES_REVIEW,
	sourcesDestinations: SOURCES_DESTINATIONS,
	reachedForestEnd,
});
