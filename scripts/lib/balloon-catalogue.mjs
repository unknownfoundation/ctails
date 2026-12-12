// Reconcile the question membership the browser reads with the converted areas, in their published order.
import { openSourceFiles } from "../repository/source-files.mjs";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { parse, walk } from "../check/html.mjs";

export function checkBalloonCatalogue(app, page) {
	const sources = openSourceFiles(resolve(app, "../.."));
	const read = (file) =>
		JSON.parse(
			sources.read(join(app, "../../data/cloudballoon", file), "utf8"),
		);
	try {
		const scripts = [...walk(parse(readFileSync(page, "utf8")))].filter(
			(node) => node.name === "script" && node.attributes.id === "catalogue",
		);
		if (scripts.length !== 1) throw new Error("expected one inline catalogue");
		const { areaIds, rows } = JSON.parse(
			scripts[0].children.map((node) => node.text).join(""),
		);
		if (typeof areaIds !== "string")
			throw new Error("expected base64 question IDs");
		const areas = JSON.parse(
			gunzipSync(Buffer.from(atob(areaIds), "latin1")).toString("utf8"),
		);
		if (!areas || typeof areas !== "object" || Array.isArray(areas))
			throw new Error("expected an area map");
		const catalogue = read("catalogue.json");
		const { shouldOfferTwoAnswerQuestions } = JSON.parse(
			sources.read(join(app, "config/quiz-rules.json"), "utf8"),
		);
		if (typeof shouldOfferTwoAnswerQuestions !== "boolean")
			throw new Error("shouldOfferTwoAnswerQuestions must be true or false");
		const entries = Object.entries(areas);
		if (entries.length !== catalogue.areas.length)
			throw new Error("area count differs from the converted catalogue");
		let questions = 0;
		for (const [index, area] of catalogue.areas.entries()) {
			const [id, ids] = entries[index];
			if (id !== area)
				throw new Error(`area ${index + 1} is ${id}, expected ${area}`);
			const expected = read(`areas/${area}.json`).questions.filter(
				(question) =>
					shouldOfferTwoAnswerQuestions ||
					question.choices.filter((choice) => choice.is_right).length === 1,
			);
			if (!Array.isArray(ids) || ids.length !== expected.length)
				throw new Error(`${area}: question count differs`);
			for (const [position, question] of expected.entries()) {
				if (
					typeof ids[position] !== "string" ||
					ids[position] !== question.id
				) {
					throw new Error(
						`${area}: question ${position + 1} is ${JSON.stringify(ids[position])}, expected ${JSON.stringify(question.id)}`,
					);
				}
			}
			questions += ids.length;
		}
		const offered = catalogue.quizzes
			.filter(
				({ id }) =>
					id !== "all" && areas[id].length >= catalogue.smallestOfferedQuiz,
			)
			.map(({ id }) => id);
		if (offered.length > 1) offered.unshift("all");
		if (JSON.stringify(rows) !== JSON.stringify(offered))
			throw new Error("public rows differ from qualifying areas");
		return { areas: entries.length, questions };
	} catch (error) {
		throw new Error(`${page}: inline catalogue: ${error.message}`, {
			cause: error,
		});
	}
}
