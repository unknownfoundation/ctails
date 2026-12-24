// Use each part’s own renderer where registration holds records instead of markup.
import { gunzipSync } from "node:zlib";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { resolveWordForm } from "../../../src/shared/build/words.mjs";
import { requireQuizArea } from "../../../src/cloudballoon/features/quiz/adapters/question-parts.mjs";
import { renderSourceLinks } from "../../../src/shared/sources/source-links.mjs";
import { renderChoiceFace } from "../../../src/shared/controls/render-choice-face.mjs";
import { buildQuestionView } from "../../../src/cloudballoon/features/quiz/managers/question-presentation.mjs";
import { buildMissedAnswersView } from "../../../src/cloudballoon/features/quiz/managers/missed-answers-presentation.mjs";
import { renderField } from "../../../src/cloudsoup/build/templates/render-field.mjs";

const MARKUP_FIELD_SUFFIX = /(?:^|\.)html$/i;
const MARKUP_OPENING = /^\s*</;

const AREA_ID = /^[a-z][a-z0-9-]*$/;
const CARD_ID = /^[a-z0-9][a-z0-9/-]*\/[a-z0-9:/.-]+#[a-z0-9-]+$/;

const readForestAnswerIds = (content) => {
	const groups = Object.entries(
		JSON.parse(gunzipSync(Buffer.from(content, "base64"))),
	);

	if (
		!groups.length ||
		groups.some(
			([area, areaIds]) =>
				!(AREA_ID.test(area) && Array.isArray(areaIds) && areaIds.length) ||
				areaIds.some((id) => typeof id !== "string" || !CARD_ID.test(id)),
		)
	) {
		throw new Error("invalid Forest answer index");
	}

	const ids = groups.flatMap(([, cards]) => cards);

	if (new Set(ids).size !== ids.length)
		throw new Error("invalid Forest answer index: duplicate card ID");

	return ids;
};

const resolveSearchMarkup = ({ areas, uncovered }) => {
	const rows = [];

	for (const [index, area] of areas.entries()) {
		const at = "areas[" + index + "]";
		rows.push({ at: at + ".name", html: renderField(area.name) });
		area.cards.forEach((card, i) => {
			rows.push({ at: at + ".cards[" + i + "]", html: card.html });
		});
	}
	uncovered.forEach((entry, i) => {
		rows.push({ at: "uncovered[" + i + "]", html: entry.html });
	});

	return rows;
};

const resolveQuestionMarkup = (content, name, context) => {
	const area = JSON.parse(gunzipSync(Buffer.from(content, "base64")));
	const { questions, services } = area;

	requireQuizArea(area, name);

	const resolveWord = (key, values = {}) =>
		resolveWordForm(context.readWord(key), values.n).replace(
			/\{(\w+)\}/g,
			(slot, slotKey) => values[slotKey] ?? slot,
		);
	const options = {
		services,
		formatWord: resolveWord,
		word: resolveWord,
		renderFace: renderChoiceFace,
		render: renderSourceLinks,
		escape: formatHtmlText,
		marks: { choice: "" },
	};
	const fragments = questions.map((question) => {
		const choiceIds = question.choices.map((choice) => choice.id);
		const view = buildQuestionView({
			...options,
			question,
			order: choiceIds,
			staticReading: true,
		});
		const missedChoices = question.choices
			.filter((choice) => !choice.is_right)
			.map((choice) => ({ id: question.id, pickedIds: [choice.id] }));
		const report = buildMissedAnswersView({
			...options,
			questions: [question],
			result: { missed: missedChoices, timed: [] },
		});
		const verdict = buildQuestionView({
			...options,
			question,
			order: choiceIds,
			verdict: { outcome: "late", pickedIds: [] },
		});
		const judgedChoices =
			'<div class="question has-verdict"><ul class="choices">' +
			verdict.choices +
			"</ul></div>";

		return {
			at: question.id,
			html: [
				view.stem,
				view.pickCount,
				view.choices,
				judgedChoices,
				report.missed,
			].join("\n"),
		};
	});

	return fragments;
};

const readEmbeddedMarkup = (value, at, fragments) => {
	if (typeof value === "string") {
		if (!at || MARKUP_FIELD_SUFFIX.test(at) || MARKUP_OPENING.test(value))
			fragments.push({ at, html: value });
	} else if (value && typeof value === "object") {
		for (const [key, child] of Object.entries(value))
			readEmbeddedMarkup(child, at ? at + "." + key : key, fragments);
	}
};

// Column indexes link a review table’s displayed position to its stored checkpoint value.
const checkPositions = ({ fields, positions }) => {
	const rows = Object.values(positions ?? {});

	if (!rows.length) throw new Error("review holds no positions");
	for (const row of rows) {
		if (
			!(
				row &&
				["game", "phase", "revision"].every((key) => Object.hasOwn(row, key))
			)
		) {
			throw new Error("review position lacks a game, phase or revision");
		}
		for (const [key, index] of Object.entries(row)) {
			if (
				!(Array.isArray(fields?.[key]) && Number.isInteger(index)) ||
				index < 0 ||
				index >= fields[key].length
			) {
				throw new Error("review position has no " + key + " at index " + index);
			}
		}
	}
};

export const resolvePartMarkup = (
	{ site: product, name, content, context },
	products = {},
) => {
	const policy = context?.policy ?? products[product] ?? {};
	let fragments = [];

	if (name === policy.searchPart) fragments = resolveSearchMarkup(content);
	else if (name === policy.answerIndex) {
		readForestAnswerIds(content);

		return fragments;
	} else if (
		policy.encodedQuestions &&
		typeof content === "string" &&
		!content.trimStart().startsWith("<")
	) {
		fragments = resolveQuestionMarkup(content, name, context);
	} else {
		if (policy.reviewPrefix && name.startsWith(policy.reviewPrefix)) {
			const review =
				typeof content === "string"
					? JSON.parse(gunzipSync(Buffer.from(content, "base64")))
					: content;
			checkPositions(review);
			readEmbeddedMarkup(review, "", fragments);

			// An engine record can also carry reader-facing markup or drawings.
			return fragments;
		}
		readEmbeddedMarkup(content, "", fragments);
	}
	if (!fragments.length) throw new Error("part holds missing or empty markup");

	return fragments;
};
