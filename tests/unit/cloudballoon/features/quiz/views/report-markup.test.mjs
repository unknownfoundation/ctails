import assert from "node:assert/strict";
import { it } from "node:test";
import { renderReportView } from "../../../../../../src/cloudballoon/features/quiz/views/report-markup.mjs";

const MI_PICK_PATTERN = /mi-pick/;

const CLASS_MISSED_TIME_DATA_PATTERN =
	/class="is-missed is-time" data-question="late"/;

const NO_ANSWER_TIME_PATTERN = /No answer in time/;

const CLASS_MISSED_CORRECT_LI_PATTERN =
	/class="missed-correct"><li><span>Archive<\/span><\/li>/;

it("draws an expired miss with the supplied correct choice and no invented player pick", () => {
	const question = {
		id: "late",
		situation: "Storage",
		ask: "What now?",
		choices: [{ id: "a", text: "Archive" }],
	};
	const { missed } = renderReportView({
		missed: [
			{
				question,
				picks: [],
				fieldReferences: new Map(),
				correct: [
					{
						choice: question.choices[0],
						index: 0,
						statementText: null,
						hasStatement: false,
					},
				],
				timed: true,
			},
		],
		formatWord: () => "No answer in time",
		word: () => "",
		escape: (value) => value,
		render: () => "",
	});
	assert.match(missed, CLASS_MISSED_TIME_DATA_PATTERN);
	assert.match(missed, NO_ANSWER_TIME_PATTERN);
	assert.match(missed, CLASS_MISSED_CORRECT_LI_PATTERN);
	assert.doesNotMatch(missed, MI_PICK_PATTERN);
});
