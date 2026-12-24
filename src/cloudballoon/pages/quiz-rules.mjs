// Cloud Balloon's quiz settings for the templates and the page script.
import { readSourceRecord } from "../../shared/build/source-record.mjs";
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { join } from "node:path";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { writeBuildProblem } from "../../shared/build/problems.mjs";
import { SECONDS_PER_MINUTE } from "../../shared/controls/clock-figure.mjs";
import { freezeRecord } from "../features/quiz/quiz-page.mjs";

const QUIZ_RULES_PATH = "features/quiz/config/quiz-rules.mjs";
const KEYS = [
	"climb",
	"length",
	"signals",
	"time",
	"shouldOfferTwoAnswerQuestions",
];

const QUIZ_RULES = freezeRecord(
	readSourceRecord(
		buildSourceFileReader(SOURCE_ROOT).read(
			join(SITE_SOURCE_FOLDER, QUIZ_RULES_PATH),
			"utf8",
		),
	),
);
for (const k of Object.keys(QUIZ_RULES))
	if (!KEYS.includes(k))
		writeBuildProblem(`${QUIZ_RULES_PATH} holds "${k}", which no rule names`);
if (typeof QUIZ_RULES.shouldOfferTwoAnswerQuestions !== "boolean")
	throw new Error(
		`${QUIZ_RULES_PATH}: shouldOfferTwoAnswerQuestions must be true or false`,
	);
const lengths = QUIZ_RULES.length;
if (
	!Array.isArray(lengths) ||
	!lengths.length ||
	!lengths.every(
		(size, index) =>
			Number.isSafeInteger(size) && size > (lengths[index - 1] ?? 0),
	)
) {
	throw new Error(
		`${QUIZ_RULES_PATH}: length must list positive integers in ascending order`,
	);
}

// a new visit starts on a time the setup offers, so a rules file whose start is not among the choices cannot be built
function requireOfferedStartTime(time) {
	if (!time.choices.includes(time.chosen)) {
		throw new Error(
			`${QUIZ_RULES_PATH}: time.chosen must be one of time.choices`,
		);
	}
	return time;
}
requireOfferedStartTime(QUIZ_RULES.time);

// setup words each choice in minutes, so a choice that is not a whole number of them would be worded wrongly
function requireWholeMinuteChoices(time) {
	if (
		!time.choices.every(
			(seconds) =>
				Number.isSafeInteger(seconds / SECONDS_PER_MINUTE) && seconds > 0,
		)
	) {
		throw new Error(`${QUIZ_RULES_PATH}: time.choices must be whole minutes`);
	}
	return time;
}
requireWholeMinuteChoices(QUIZ_RULES.time);

export { QUIZ_RULES, requireOfferedStartTime, requireWholeMinuteChoices };
