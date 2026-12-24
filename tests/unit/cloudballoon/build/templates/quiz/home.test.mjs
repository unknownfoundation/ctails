// The quiz row and its specimen keep the complete artwork visible.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import {
	renderLabelledWord,
	renderWord,
} from "../../../../../../src/cloudballoon/build/content/locales.mjs";
import { buildQuestionPool } from "../../../../../../src/cloudballoon/build/content/quiz/question-pool.mjs";
import { renderQuizList } from "../../../../../../src/cloudballoon/build/templates/quiz/home.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const GAP_VAR_SPACE_PATTERN = /\bgap:\s*var\(--space-1\)/;

const MARGIN_INLINE_START_LEFT_PATTERN = /\bmargin(?:-inline-start|-left)\s*:/;

const CLASS_QUIZ_NONE_PATTERN = /<p class="quiz-none"[^>]*>[\s\S]*?<\/p>/;

const DATA_LABEL_HOME_NO_QUESTIONS_PATTERN = /data-label="home.noQuestions"/;

const DATA_LABEL_FILL_PATTERN = /data-label-fill="([^"]+)"/;

const DATA_LABEL_HOME_QUESTION_COUNT_PATTERN =
	/data-label="home.questionCount"[^>]*>12 questions<\/span>/;

const DATA_LABEL_FILL_QUOT_PATTERN = /data-label-fill="\{&quot;n&quot;:12\}"/;

const sheets = [
	["quiz selection", "src/cloudballoon/features/quiz/views/home.css"],
];

describe("Quiz service icons", () => {
	for (const [screen, path] of sheets) {
		it(`separates adjacent service icons on the ${screen}`, () => {
			const css = readFileSync(resolveSourceUrl(path), "utf8");
			const rules = [...css.matchAll(/\.quiz-icons\s*([^{}]*)\{([^{}]*)\}/g)];
			const row = rules.find(([, suffix]) => suffix.trim() === "");
			assert.ok(row, "the icon row has no layout rule");
			assert.match(row[2], GAP_VAR_SPACE_PATTERN);
			assert.ok(
				!rules.some(
					([, suffix, declarations]) =>
						suffix.includes("+") &&
						MARGIN_INLINE_START_LEFT_PATTERN.test(declarations),
				),
			);
		});
	}
});

it("Home names the empty areas in one sentence from one template, without a comma before or", () => {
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
	}).match(CLASS_QUIZ_NONE_PATTERN)[0];
	assert.equal(
		html.replace(/<[^>]*>/g, ""),
		"No questions on Migration, Cost or Business applications yet.",
	);
	assert.match(html, DATA_LABEL_HOME_NO_QUESTIONS_PATTERN);
	const fields = JSON.parse(
		html.match(DATA_LABEL_FILL_PATTERN)[1].replaceAll("&quot;", '"'),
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
		renderDrawing: () => "",
		renderLabelledWord,
		renderWord,
	});

	assert.match(html, DATA_LABEL_HOME_QUESTION_COUNT_PATTERN);
	assert.match(html, DATA_LABEL_FILL_QUOT_PATTERN);
});

it("the built list counts a one- or two-question area in All areas and names only empty areas", () => {
	for (const [count, expected] of [
		[
			0,
			[
				["all", "5 questions"],
				["storage", "2 questions"],
				["compute", "3 questions"],
			],
		],
		[
			1,
			[
				["all", "6 questions"],
				["storage", "2 questions"],
				["compute", "3 questions"],
				["cost", "1 question"],
			],
		],
		[
			2,
			[
				["all", "7 questions"],
				["storage", "2 questions"],
				["compute", "3 questions"],
				["cost", "2 questions"],
			],
		],
	]) {
		const areaFiles = [
			["storage", "Storage", 2],
			["compute", "Compute", 3],
			["cost", "Cost", count],
		].map(([id, name, n]) => ({
			id,
			name,
			field: `fixture#${id}`,
			questions: Array.from({ length: n }, (_, i) => ({ id: `${id}/${i}` })),
		}));
		const catalogue = {
			quizzes: [
				{
					id: "all",
					isAll: true,
					name: "All areas",
					iconAddresses: [],
					initial: "A",
				},
				...areaFiles.map(({ id, name, field }) => ({
					id,
					name,
					field,
					iconAddresses: [],
					initial: name[0],
				})),
			],
		};
		const pool = buildQuestionPool({
			catalogue,
			areaFiles,
			defaultArea: "storage",
		});
		const html = renderQuizList({
			rows: pool.quizzes,
			unlisted: pool.unlistedFields,
			renderMasthead: () => "",
			renderDrawing: () => "",
			renderWord,
			renderLabelledWord,
		});
		const doc = builtDocument(html);
		assert.deepEqual(
			doc
				.querySelectorAll(".quiz-row")
				.map((row) => [
					row.dataset.area,
					row.querySelector(".quiz-count").textContent,
				]),
			expected,
		);
		assert.equal(
			doc.querySelector(".quiz-none")?.textContent,
			count === 0 ? "No questions on Cost yet." : undefined,
		);
	}
});

it("draws the prepared all-areas row with its locale label and supplied count", () => {
	const markup = renderQuizList({
		rows: [
			{
				id: "all",
				isAll: true,
				name: "All areas",
				initial: "A",
				iconAddresses: [],
				questionCount: 12,
			},
		],
		unlisted: [],
		renderMasthead: () => "<header></header>",
		renderDrawing: (_name, { letter }) => letter,
		renderLabelledWord: (key, values) =>
			key === "areas.all" ? "All areas" : String(values.n),
		renderWord: () => "",
	});
	assert.ok(markup.includes('data-area="all" data-name="All areas"'));
	assert.ok(markup.includes('<span class="service-icon letter-tile">A</span>'));
	assert.ok(markup.includes("All areas12"));
});
