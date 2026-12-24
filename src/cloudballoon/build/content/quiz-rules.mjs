// Cloud Balloon's quiz settings for the templates and the page script.

import { join } from "node:path";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { readSourceRecord } from "../../../shared/build/source-record.mjs";
import { SECONDS_PER_MINUTE } from "../../../shared/consts/time.mjs";
import { applyRecordFreeze } from "../../features/quiz/quiz.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

const QUIZ_RULES_PATH = "features/quiz/config/quiz-rules.mjs";

const QUIZ_RULES_SCHEMA_PATH = "features/quiz/config/quiz-rules-schema.mjs";

const sourceFiles = buildSourceFileReader(SOURCE_ROOT);

const ruleSchema = readSourceRecord(
	sourceFiles.read(join(siteSourceFolder, QUIZ_RULES_SCHEMA_PATH), "utf8"),
);

const keys = Object.keys(ruleSchema.properties);

const quizRules = applyRecordFreeze(
	readSourceRecord(
		sourceFiles.read(join(siteSourceFolder, QUIZ_RULES_PATH), "utf8"),
	),
);

// a new visit starts on a time the setup offers, so a rules file whose start is not among the options cannot be built
const requireOfferedStartTime = (time) => {
	if (!time.options.includes(time.chosen)) {
		throw new Error(
			`${QUIZ_RULES_PATH}: time.chosen must be one of time.options`,
		);
	}
	return time;
};

// setup words each option in minutes, so a fraction of a minute would be worded wrongly
const requireWholeMinuteOptions = (time) => {
	if (
		!time.options.every(
			(seconds) =>
				Number.isSafeInteger(seconds / SECONDS_PER_MINUTE) && seconds > 0,
		)
	) {
		throw new Error(`${QUIZ_RULES_PATH}: time.options must be whole minutes`);
	}
	return time;
};

for (const key of Object.keys(quizRules))
	if (!keys.includes(key))
		writeBuildProblem(`${QUIZ_RULES_PATH} holds "${key}", which no rule names`);

const lengths = quizRules.length;

if (
	!(
		Array.isArray(lengths) &&
		lengths.length &&
		lengths.every(
			(size, index) =>
				Number.isSafeInteger(size) && size > (lengths[index - 1] ?? 0),
		)
	)
) {
	throw new Error(
		`${QUIZ_RULES_PATH}: length must list positive integers in ascending order`,
	);
}

requireOfferedStartTime(quizRules.time);

requireWholeMinuteOptions(quizRules.time);

export { quizRules };
