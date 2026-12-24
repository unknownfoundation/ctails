import home from "../../../../../../src/cloudballoon/locales/home.mjs";
import { renderQuizList } from "../../../../../../src/cloudballoon/build/templates/quiz/home.mjs";
import {
	renderLabelledWord,
	renderWord,
} from "../../../../../../src/cloudballoon/build/content/locales.mjs";
// The quiz row and its specimen keep the complete artwork visible.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";

const sheets = [
	["quiz selection", "src/cloudballoon/features/quiz/views/home.css"],
];

describe("Quiz service icons", () => {
	for (const [screen, path] of sheets) {
		it("separates adjacent service icons on the " + screen, () => {
			const css = readFileSync(resolveSourceUrl(path), "utf8");
			const rules = [...css.matchAll(/\.quiz-icons\s*([^{}]*)\{([^{}]*)\}/g)];
			const row = rules.find(([, suffix]) => suffix.trim() === "");
			assert.ok(row, "the icon row has no layout rule");
			assert.match(row[2], /\bgap:\s*var\(--space-1\)/);
			assert.ok(
				!rules.some(
					([, suffix, declarations]) =>
						suffix.includes("+") &&
						/\bmargin(?:-inline-start|-left)\s*:/.test(declarations),
				),
			);
		});
	}
});

it("Home names the empty areas in one sentence from one template, without a comma before or", async () => {
	const emptyAreas = ["Migration", "Cost", "Business applications"].map(
		(name, index) => ({
			field: `fixture#areas[${index}].name`,
			name,
		}),
	);
	const html = renderQuizList({
		rows: [],
		unlisted: emptyAreas,
		renderMasthead: () => "",
		renderLabelledWord,
		renderWord,
	}).match(/<p class="quiz-none"[^>]*>[\s\S]*?<\/p>/)[0];
	assert.equal(home.noQuestions, "No questions on {areas} yet.");
	assert.equal(
		html.replace(/<[^>]*>/g, ""),
		"No questions on Migration, Cost or Business applications yet.",
	);
	assert.match(html, /data-label="home.noQuestions"/);
	const fields = JSON.parse(
		html.match(/data-label-fill="([^"]+)"/)[1].replaceAll("&quot;", '"'),
	).areas.disjunction;
	const marked = [
		...html.matchAll(/<span data-field="([^"]+)">([^<]+)<\/span>/g),
	];
	assert.deepEqual(
		marked.map((match) => match[1]),
		fields,
	);
	assert.deepEqual(
		marked.map((match) => match[2]),
		["Migration", "Cost", "Business applications"],
	);
});

it("shows the area count with its translated label and the original count value", () => {
	const html = renderQuizList({
		rows: [
			{
				id: "storage",
				name: "Storage",
				field: "areas#storage",
				iconAddresses: [],
				initial: "S",
				questionCount: 12,
			},
		],
		unlisted: [],
		renderMasthead: () => "",
		drawing: () => "",
		renderLabelledWord,
		renderWord,
	});

	assert.match(
		html,
		/data-label="home.questionCount"[^>]*>12 questions<\/span>/,
	);
	assert.match(html, /data-label-fill="\{&quot;n&quot;:12\}"/);
});
