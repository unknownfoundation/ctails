// Tables, plays and helpers that the tests of draw-questions share.
import { pool } from "./quiz-fixtures.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { compareAsText } from "../../support/compare-as-text.mjs";

export const subject = () =>
	import("../../../src/cloudballoon/features/quiz/engine/draw-questions.mjs");

export const ids = (result) => result.questions.map((q) => q.id);

export const areasOf = (counts) =>
	counts.map((count, i) => pool(String.fromCharCode(65 + i), count));

export function draw({ drawQuestions, areas, length, options = {} }) {
	return drawQuestions({
		areas,
		areaOrder: areas.map((area) => area.id),
		seeded: buildSeededRandom,
		scope: areas.length === 1 ? areas[0].id : "all",
		length,
		seed: 0,
		...options,
	});
}

export const sorted = (values) => [...values].sort(compareAsText);

const bands = ["low", "middle", "court", "ace"];

export function stratifiedArea(id, bandSizes) {
	const bandList = bandSizes.flatMap((count, index) =>
		Array(count).fill(bands[index]),
	);
	const area = pool(id, bandList.length);
	area.questions.forEach((record, index) => {
		record.band = bandList[index];
		record.difficulty = record.band === "court" ? "explain" : "recognise";
		record.groupPosition = index % 8 < 3 ? 1 : 2 + (index % 4);
		record.group = id + record.groupPosition;
		record.services = [id + (index % 8)];
	});
	return area;
}
