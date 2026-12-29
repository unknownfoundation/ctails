// Every record of Balloon is checked against its schema; a record that fails, or that refers to one left out, is left out.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectHeldQuizRecords } from "../../../../../src/cloudballoon/build/content/select-held-quiz-records.mjs";
import { buildHeldProbe } from "../../../../support/shared/build-held-probe.mjs";
import { readFixtureProductRecord } from "../../../../../scripts/shared/testing/roots.mjs";
import { formatWord } from "../../../../../src/cloudballoon/build/content/locales.mjs";
import { buildQuestionView } from "../../../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { buildMissedAnswersView } from "../../../../../src/cloudballoon/features/quiz/managers/missed-answers-presentation.mjs";
import { renderChoiceFace } from "../../../../../src/cloudballoon/features/quiz/views/render-choice-face.mjs";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../../src/shared/sources/source-links.mjs";
import { builtDocument } from "../../../../fixtures/shared/built-document.mjs";

const NAME_PATTERN = /name/;

const readData = (name) => {
	const schemaName = name.startsWith("schemas/")
		? name.slice("schemas/".length, -".schema".length)
		: undefined;
	const stem = schemaName === "cards" ? "cards/services" : (schemaName ?? name);
	return readFixtureProductRecord("cloudballoon", `${stem}.json`, schemaName);
};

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

	it("leaves out a question with an unresolved choice evidence pointer and names the reason", () => {
		const first = readData("areas/compute").questions[0];
		for (const field of ["statement", "difference"]) {
			const { held, report } = select({
				"areas/compute": (area) => ({
					...area,
					questions: area.questions.map((question) =>
						question.id !== first.id
							? question
							: {
									...question,
									choices: question.choices.map((choice, index) =>
										index === (field === "statement" ? 0 : 1)
											? {
													...choice,
													[field]: {
														...choice[field],
														pointer: "missing-evidence",
													},
												}
											: choice,
									),
								},
					),
				}),
			});
			assert.equal(countQuestions(held), countQuestions(whole.held) - 1);
			const [entry] = report.leftOut;
			assert.equal(entry.id, first.id);
			assert.ok(entry.error.includes(field));
			assert.ok(entry.error.includes("missing-evidence"));
		}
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

it("keeps a question and its statement evidence when a difference has only whitespace", () => {
	const { held, report } = select({
		"areas/storage": (area) => {
			const question = area.questions.find(
				({ id }) => id === "amazon-s3-access-point-policy",
			);
			question.choices[2].statement.text =
				"It gives a reader temporary access to one object.";
			question.choices[2].difference.text = "  ";
			return area;
		},
	});
	const question = held.areaFiles
		.find(({ id }) => id === "storage")
		.questions.find(({ id }) => id === "amazon-s3-access-point-policy");
	const services = Object.fromEntries(
		held.services.map(({ key, ...service }) => [key, service]),
	);
	const pickedIds = ["access-point-policy-presigned-url"];
	const markup = {
		services,
		formatWord,
		escape: formatHtmlText,
		render: renderSourceLinks,
	};
	const verdict = builtDocument(
		buildQuestionView({
			...markup,
			renderFace: renderChoiceFace,
			question,
			order: question.choices.map(({ id }) => id),
			verdict: { outcome: "wrong", pickedIds },
		}).choices,
	);
	const missed = builtDocument(
		buildMissedAnswersView({
			...markup,
			result: { missed: [{ id: question.id, pickedIds }], timed: [] },
			questions: [question],
		}).missed,
	);
	assert.deepEqual(
		[verdict, missed].map(
			(doc) =>
				doc
					.querySelectorAll("[data-explanation]")
					.find(
						(node) =>
							node.getAttribute("data-explanation") === "choices[2].difference",
					)?.textContent ?? null,
		),
		[null, null],
	);
	for (const doc of [verdict, missed]) {
		const statement = doc
			.querySelectorAll("[data-explanation]")
			.find(
				(node) =>
					node.getAttribute("data-explanation") === "choices[2].statement",
			);
		const link = statement.querySelector(
			'a[href="https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html"]',
		);
		assert.equal(link.textContent, "AWS page");
		assert.equal(
			link.getAttribute("aria-label"),
			"AWS page — It gives a reader temporary access to one object. (opens a new tab)",
		);
	}
	assert.equal(question.choices[2].difference, null);
	assert.deepEqual(report.leftOut, [
		{
			file: "areas/storage.json.questions.choices[2].difference.text",
			id: "amazon-s3-access-point-policy",
			error: "Empty difference text",
		},
	]);
});

for (const fault of [
	{
		title: "empty text",
		area: "storage",
		id: "amazon-s3-access-point-policy",
		pick: "access-point-policy-presigned-url",
		text: "",
		retainedFact: null,
	},
	{
		title: "whitespace-only text",
		area: "storage",
		id: "amazon-s3-access-point-policy",
		pick: "access-point-policy-presigned-url",
		text: "  ",
		retainedFact: null,
	},
	{
		title: "whitespace-only text beside a choice fact",
		area: "networking",
		id: "amazon-vpc-gateway-endpoint",
		pick: "amazon-vpc-gateway-endpoint-interface",
		text: "  ",
		retainedFact: "Endpoint routing method: DNS",
	},
]) {
	it(`leaves out statement evidence with ${fault.title} and keeps the choice`, () => {
		const { held, report } = select({
			[`areas/${fault.area}`]: (area) => {
				area.questions.find(
					({ id }) => id === fault.id,
				).choices[2].statement.text = fault.text;
				return area;
			},
		});
		const question = held.areaFiles
			.find(({ id }) => id === fault.area)
			.questions.find(({ id }) => id === fault.id);
		const pickedIds = [fault.pick];
		const presentation = {
			question,
			order: question.choices.map(({ id }) => id),
			services: Object.fromEntries(
				held.services.map(({ key, ...service }) => [key, service]),
			),
			formatWord,
			escape: formatHtmlText,
			render: renderSourceLinks,
			renderFace: renderChoiceFace,
		};
		const documents = [
			buildQuestionView({
				...presentation,
				verdict: { outcome: "wrong", pickedIds },
			}).choices,
			buildQuestionView({ ...presentation, staticReading: true }).choices,
			buildMissedAnswersView({
				...presentation,
				result: { missed: [{ id: question.id, pickedIds }], timed: [] },
				questions: [question],
			}).missed,
		].map(builtDocument);
		const explanations = documents.map((doc) =>
			doc.querySelectorAll("[data-explanation]"),
		);
		const affected = explanations.map((nodes) =>
			nodes.find(
				(node) =>
					node.getAttribute("data-explanation") === "choices[2].statement",
			),
		);
		assert.deepEqual(
			{
				texts: affected.map((node) => node?.textContent ?? null),
				links: affected.map(
					(node) => node?.querySelectorAll(".source-link").length ?? 0,
				),
				omitted: question.choices[2].statement,
				report: report.leftOut,
			},
			{
				texts: [fault.retainedFact, fault.retainedFact, null],
				links: [0, 0, 0],
				omitted: null,
				report: [
					{
						file: `areas/${fault.area}.json.questions.choices[2].statement.text`,
						id: fault.id,
						error: "Empty statement text",
					},
				],
			},
		);
		for (const nodes of explanations) {
			const neighbour = nodes.find(
				(node) =>
					node.getAttribute("data-explanation") === "choices[0].statement",
			);
			assert.equal(
				neighbour.querySelector('[data-label="source.awsPage"]').textContent,
				"AWS page",
			);
		}
		for (const doc of documents.slice(0, 2))
			assert.equal(doc.querySelectorAll("[data-choice]").length, 3);
	});
}
