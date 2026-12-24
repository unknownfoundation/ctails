import assert from "node:assert/strict";
import { it } from "node:test";
import { renderReportView } from "../../../../../../src/cloudballoon/features/quiz/views/report-markup.mjs";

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
				correct: [{ choice: question.choices[0], index: 0 }],
				timed: true,
			},
		],
		formatWord: () => "No answer in time",
		word: () => "",
		escape: (value) => value,
		render: () => "",
	});
	assert.match(missed, /class="is-missed is-time" data-question="late"/);
	assert.match(missed, /No answer in time/);
	assert.match(
		missed,
		/class="missed-correct"><li><span>Archive<\/span><\/li>/,
	);
	assert.doesNotMatch(missed, /mi-pick/);
});
