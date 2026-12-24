import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuizHomeRows } from "../../../../../../src/cloudballoon/build/content/quiz/page-presentations.mjs";
import { renderQuizList } from "../../../../../../src/cloudballoon/build/templates/quiz/home.mjs";

const DATA_AREA_STORAGE_SRC_PATTERN =
	/data-area="storage"[^>]*>.*src="..\/shared\/icons\/aws\/archive.svg"/;

const DATA_AREA_COMPUTE_CLASS_PATTERN =
	/data-area="compute"[^>]*>.*class="service-icon letter-tile">C<\/span>/;

it("chooses the first letter or digit for a quiz name beginning with punctuation", () => {
	const [row] = buildQuizHomeRows({
		quizzes: [{ id: "net", name: ".NET Tools", icons: [] }],
		services: {},
		iconAddress: "../shared/icons/",
		formatWord: () => "",
	});

	assert.equal(row.initial, "N");
});

it("prepares the home row as an icon or a letter tile according to the supplied service", () => {
	const markup = renderQuizList({
		rows: buildQuizHomeRows({
			quizzes: [
				{
					id: "storage",
					name: "Storage",
					field: "area.storage",
					icons: ["archive"],
					questionCount: 20,
				},
				{
					id: "compute",
					name: "Compute",
					field: "area.compute",
					icons: ["missing"],
					questionCount: 3,
				},
			],
			services: { archive: { icon: "archive.svg" } },
			iconAddress: "../shared/icons/",
			formatWord: () => "",
		}),
		unlisted: [],
		renderMasthead: () => "<header></header>",
		renderDrawing: (_name, { letter }) => letter,
		renderLabelledWord: (_key, { n }) => n,
		renderWord: () => "",
	});
	assert.match(markup, DATA_AREA_STORAGE_SRC_PATTERN);
	assert.match(markup, DATA_AREA_COMPUTE_CLASS_PATTERN);
});
