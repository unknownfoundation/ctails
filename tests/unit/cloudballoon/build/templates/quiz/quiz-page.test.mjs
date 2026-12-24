import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuizHome } from "../../../../../../src/cloudballoon/build/templates/quiz/quiz-page.mjs";

it("prepares the home row as an icon or a letter tile according to the supplied service", () => {
	const markup = renderQuizHome({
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
		unlisted: [],
		renderMasthead: () => "<header></header>",
		drawing: (_name, { letter }) => letter,
		renderLabelledWord: (_key, { n }) => n,
		renderWord: () => "",
		formatWord: () => "",
	});
	assert.match(
		markup,
		/data-area="storage"[^>]*>.*src="..\/shared\/icons\/aws\/archive.svg"/,
	);
	assert.match(
		markup,
		/data-area="compute"[^>]*>.*class="service-icon letter-tile">C<\/span>/,
	);
});
