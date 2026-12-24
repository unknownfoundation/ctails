// Which of Balloon's records refer to which: a question to its service group and to each service its choices and thread draw on, a quiz to the services whose icons it shows. The rule itself, and the report of what it left out, are the shared selection's.
import {
	checkRecordLists,
	selectHeldLists,
} from "../../../shared/build/select-held-records.mjs";
import { listQuestionCardKeys } from "../../features/quiz/quiz.mjs";

/** @typedef {import("../../../shared/build/select-held-records.mjs").CheckedList} CheckedList */
/** @typedef {import("../../../shared/build/select-held-records.mjs").ListToSettle} ListToSettle */
/** @typedef {import("../../../shared/build/select-held-records.mjs").LeftOutReport} LeftOutReport */

/**
 * @typedef {object} HeldQuizRecords
 * @property {Record<string, any>} aboutRecord the about record, with the assets that hold
 * @property {Record<string, any>} catalogueRecord the catalogue, with the groups, labels and quizzes that hold
 * @property {Record<string, any>[]} services the service cards that hold
 * @property {Record<string, any>[]} areaFiles each area of the catalogue, with the questions that hold
 */

/**
 * @param {(name: string) => any} readRecord reads one JSON file of the site's data folder by its name without the extension
 * @param {{report?: LeftOutReport}} [options] where what is left out is kept
 * @returns {HeldQuizRecords}
 */
export const selectHeldQuizRecords = (readRecord, { report } = {}) => {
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
	return {
		aboutRecord: { ...about, assets: heldAssets.kept },
		catalogueRecord: {
			...catalogue,
			groups: heldGroups.kept,
			labels: heldLabels.kept,
			quizzes: heldQuizzes.kept,
		},
		services: /** @type {Record<string, any>[]} */ (heldServices.kept),
		areaFiles: areas.map(({ area }, position) => ({
			...area,
			questions: heldQuestions[position].kept,
		})),
	};
};
