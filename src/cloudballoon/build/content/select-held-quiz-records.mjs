// Which of Balloon's records refer to which: a question to its service group and to each service its choices and thread draw on, a quiz to the services whose icons it shows. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";
import { listQuestionCardKeys } from "../../features/quiz/quiz.mjs";

/** @typedef {import("../../../shared/build/select-held-records.mjs").CheckedList} CheckedList */
/** @typedef {import("../../../shared/build/select-held-records.mjs").ListToSettle} ListToSettle */
/** @typedef {import("../../../shared/build/left-out-report.mjs").LeftOutReport} LeftOutReport */

/** @param {CheckedList} questions */
const checkQuestionFields = (questions) => {
	for (const [index, record] of questions.records.entries()) {
		if (questions.failures.has(index)) continue;
		const question = /** @type {Record<string, any>} */ (record);
		if (!question.ask.trim()) {
			questions.failures.set(index, "ask: empty question text");
			continue;
		}
		const missingChoice = question.choices.findIndex(
			({ text }) => typeof text !== "string" || !text.trim(),
		);
		if (missingChoice !== -1) {
			questions.failures.set(
				index,
				`choices[${missingChoice}].text: empty choice text`,
			);
			continue;
		}
		const pointers = new Set(question.thread.map((line) => line.pointer));
		for (const [position, choice] of question.choices.entries())
			for (const field of ["statement", "difference"]) {
				const pointer = choice[field]?.pointer;
				if (pointer && !pointers.has(pointer))
					questions.failures.set(
						index,
						`choices[${position}].${field}.pointer: missing evidence pointer ${pointer}`,
					);
			}
	}
};

/**
 * @typedef {object} HeldQuizRecords
 * @property {Record<string, any>} aboutRecord the about record, with the assets that hold
 * @property {Record<string, any>} catalogueRecord the catalogue, with the groups, labels and quizzes that hold
 * @property {Record<string, any>[]} services the service cards that hold
 * @property {Record<string, any>[]} areaFiles each area of the catalogue, with the questions that hold
 */

/**
 * @param {(name: string) => any} readRecord reads one JSON file of the site's data folder by its name without the extension
 * @param {{report: LeftOutReport}} options where what is left out is kept
 * @returns {HeldQuizRecords}
 */
export const selectHeldQuizRecords = (readRecord, { report }) => {
	/** @param {string} kind */
	const readSchema = (kind) => readRecord(`schemas/${kind}.schema`);
	const about = readRecord("about");
	const [assets] = checkRecordLists({
		file: "about.json",
		schema: readSchema("about"),
		value: about,
		listPaths: ["assets"],
	});
	const [services] = checkRecordLists({
		file: "cards/services.json",
		schema: readSchema("cards"),
		value: readRecord("cards/services"),
		listPaths: [""],
	});
	const catalogue = readRecord("catalogue");
	const [groups, labels, quizzes] = checkRecordLists({
		file: "catalogue.json",
		schema: readSchema("catalogue"),
		value: catalogue,
		listPaths: ["groups", "labels", "quizzes"],
	});
	/** @type {{area: Record<string, any>, questions: CheckedList}[]} */
	const areas = catalogue.areas.map(
		/** @param {string} id */ (id) => {
			const area = readRecord(`areas/${id}`);
			const [questions] = checkRecordLists({
				file: `areas/${id}.json`,
				schema: readSchema("area"),
				value: area,
				listPaths: ["questions"],
			});
			checkQuestionFields(questions);
			return { area, questions };
		},
	);
	// Identities are unique across the lists selected together: a group and a label carry their kind.
	/** @type {ListToSettle[]} */
	const lists = [
		{ ...assets, identify: (asset) => `asset ${asset.id}` },
		{ ...services, identify: (service) => service.key },
		{ ...groups, identify: (group) => `group ${group.id}` },
		{ ...labels, identify: (label) => `label ${label.key}` },
		{
			...quizzes,
			identify: (quiz) => quiz.id,
			references: (quiz) => quiz.icons,
		},
		...areas.map(
			/** @returns {ListToSettle} */ ({ questions }) => ({
				...questions,
				identify: (question) => question.id,
				// A question draws its services and its thread lines from the card records, and sits in a service group of the catalogue.
				references: (question) => [
					`group ${question.group}`,
					...listQuestionCardKeys(question),
				],
			}),
		),
	];
	const [
		heldAssets,
		heldServices,
		heldGroups,
		heldLabels,
		heldQuizzes,
		...heldQuestions
	] = selectHeldLists(lists, { report });
	const keptServices = /** @type {Record<string, any>[]} */ (heldServices.kept);
	for (const service of keptServices) {
		if (service.href && !service.name.trim())
			report.leftOut.push({
				file: "cards/services.json.name",
				id: service.key,
				error: "Empty source link name",
			});
	}
	return {
		aboutRecord: { ...about, assets: heldAssets.kept },
		catalogueRecord: {
			...catalogue,
			groups: heldGroups.kept,
			labels: heldLabels.kept,
			quizzes: heldQuizzes.kept,
		},
		services: keptServices,
		areaFiles: areas.map(({ area }, position) => {
			const questions = /** @type {Record<string, any>[]} */ (
				structuredClone(heldQuestions[position].kept)
			);
			for (const question of questions)
				for (const [index, choice] of question.choices.entries())
					for (const field of ["statement", "difference"])
						if (
							typeof choice[field]?.text === "string" &&
							!choice[field].text.trim()
						) {
							report.leftOut.push({
								file: `areas/${area.id}.json.questions.choices[${index}].${field}.text`,
								id: question.id,
								error: `Empty ${field} text`,
							});
							choice[field] = null;
						}
			return { ...area, questions };
		}),
	};
};
