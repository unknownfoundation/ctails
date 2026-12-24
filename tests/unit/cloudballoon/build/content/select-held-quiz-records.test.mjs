// Every record of Balloon is checked against its schema; a record that fails, or that refers to one left out, is left out.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { selectHeldQuizRecords } from "../../../../../src/cloudballoon/build/content/select-held-quiz-records.mjs";
import { buildHeldProbe } from "../../../../support/shared/build-held-probe.mjs";
import { ROOT } from "../../../../../scripts/shared/testing/roots.mjs";

const NAME_PATTERN = /name/;

const DATA = join(ROOT, "data/cloudballoon");
const readData = (name) =>
	JSON.parse(readFileSync(join(DATA, `${name}.json`), "utf8"));
const select = buildHeldProbe(readData, selectHeldQuizRecords);
const countQuestions = ({ areaFiles }) =>
	areaFiles.flatMap((file) => file.questions).length;

describe("the records Balloon holds", () => {
	const whole = select();

	it("leaves nothing out of the data as it stands", () => {
		assert.deepEqual(whole.report.leftOut, []);
	});

	it("leaves out a service that fails its schema, each question that draws on it and each quiz that shows its icon, and keeps the rest", () => {
		const key = "storage/amazon-efs";
		const { held, report } = select({
			"cards/services": (services) =>
				services.map(({ name, ...service }) =>
					service.key === key ? service : { name, ...service },
				),
		});
		assert.equal(
			held.services.some((service) => service.key === key),
			false,
		);
		assert.ok(countQuestions(held) < countQuestions(whole.held));
		assert.ok(
			held.catalogueRecord.quizzes.every(({ icons }) => !icons.includes(key)),
		);
		assert.ok(
			held.catalogueRecord.quizzes.length <
				whole.held.catalogueRecord.quizzes.length,
		);
		assert.ok(held.catalogueRecord.quizzes.length > 0);
		const entry = report.leftOut.find(({ id }) => id === key);
		assert.match(entry.error, NAME_PATTERN);
		for (const file of ["catalogue.json.quizzes"])
			assert.ok(
				report.leftOut.some(
					(left) => left.file === file && left.followed?.includes(key),
				),
				file,
			);
	});

	it("leaves out a question whose group the catalogue lacks", () => {
		const { held, report } = select({
			"areas/compute": (area) => ({
				...area,
				questions: area.questions.map((question, index) =>
					index === 0 ? { ...question, group: "no-such-group" } : question,
				),
			}),
		});
		assert.equal(countQuestions(held), countQuestions(whole.held) - 1);
		assert.ok(
			report.leftOut.some(({ followed }) =>
				followed?.includes("group no-such-group"),
			),
		);
	});

	it("leaves out a broken bundled asset without stopping the build", () => {
		const { held, report } = select({
			about: (about) => ({
				...about,
				assets: about.assets.map(({ licence, ...asset }, position) =>
					position === 0 ? asset : { licence, ...asset },
				),
			}),
		});
		assert.equal(
			held.aboutRecord.assets.length,
			whole.held.aboutRecord.assets.length - 1,
		);
		assert.deepEqual(
			report.leftOut.map(({ file }) => file),
			["about.json.assets"],
		);
	});
});
