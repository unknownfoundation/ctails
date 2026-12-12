// The markup in a built registration. Search and game parts carry fragments among their lookup data.
// Balloon registers gzip JSON instead: pass its shipped records through the quiz's own question, answer and
// report templates. Exercise each wrong pick so its difference and missed-answer text can be read.
import { gunzipSync } from "node:zlib";
import { escapeHtml } from "../../../src/shared/lib/escape.mjs";
import { form } from "../../build/words.mjs";
import { requireQuizArea } from "../../../src/cloudballoon/adapters/question-parts.mjs";
import { renderSourceLinks } from "../../../src/shared/views/sources/source-links.mjs";
import { choiceFace } from "../../../src/shared/views/controls/choice-face.mjs";
import { questionView } from "../../../src/cloudballoon/features/quiz/question-view.mjs";
import { reportView } from "../../../src/cloudballoon/features/quiz/report-view.mjs";
import { renderField } from "../../../src/cloudsoup/pages/field-markup.mjs";

const AREA_ID = /^[a-z][a-z0-9-]*$/;
const CARD_ID = /^[a-z0-9][a-z0-9/-]*\/[a-z0-9:/.-]+#[a-z0-9-]+$/;

export function forestAnswerIds(content) {
	const groups = Object.entries(
		JSON.parse(gunzipSync(Buffer.from(content, "base64"))),
	);
	if (
		!groups.length ||
		groups.some(
			([area, ids]) =>
				!AREA_ID.test(area) ||
				!Array.isArray(ids) ||
				!ids.length ||
				ids.some((id) => typeof id !== "string" || !CARD_ID.test(id)),
		)
	) {
		throw new Error("invalid Forest answer index");
	}
	const ids = groups.flatMap(([, cards]) => cards);
	if (new Set(ids).size !== ids.length)
		throw new Error("invalid Forest answer index: duplicate card ID");
	return ids;
}

// Search result headings carry {text, ref}; every card and uncovered service carries its built HTML.
function searchMarkup({ areas, uncovered }) {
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
}

function questionMarkup(content, name, context) {
	const area = JSON.parse(gunzipSync(Buffer.from(content, "base64")));
	const { questions, services } = area;
	requireQuizArea(area, name);
	const say = (key, values = {}) =>
		form(context.word(key), values.n).replace(
			/\{(\w+)\}/g,
			(slot, k) => values[k] ?? slot,
		);
	const options = {
		services,
		say,
		word: say,
		renderFace: choiceFace,
		render: renderSourceLinks,
		escape: escapeHtml,
		marks: { choice: "" },
	};
	const fragments = questions.map((question) => {
		const order = question.choices.map((choice) => choice.id);
		const view = questionView({
			...options,
			question,
			order,
			staticReading: true,
		});
		const missed = question.choices
			.filter((choice) => !choice.is_right)
			.map((choice) => ({ id: question.id, pickedIds: [choice.id] }));
		const report = reportView({
			...options,
			questions: [question],
			result: { missed, timed: [] },
		});
		const verdict = questionView({
			...options,
			question,
			order,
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
}

function embeddedMarkup(value, at, fragments) {
	if (typeof value === "string") {
		if (!at || /(?:^|\.)html$/i.test(at) || /^\s*</.test(value))
			fragments.push({ at, html: value });
	} else if (value && typeof value === "object") {
		for (const [key, child] of Object.entries(value))
			embeddedMarkup(child, at ? at + "." + key : key, fragments);
	}
}

// A Forest review stores table positions as indexes into columns of checkpoint values.
function checkPositions({ fields, positions }) {
	const rows = Object.values(positions ?? {});
	if (!rows.length) throw new Error("review holds no positions");
	for (const row of rows) {
		if (
			!row ||
			!["game", "phase", "revision"].every((key) => Object.hasOwn(row, key))
		) {
			throw new Error("review position lacks a game, phase or revision");
		}
		for (const [key, index] of Object.entries(row)) {
			if (
				!Array.isArray(fields?.[key]) ||
				!Number.isInteger(index) ||
				index < 0 ||
				index >= fields[key].length
			) {
				throw new Error("review position has no " + key + " at index " + index);
			}
		}
	}
}

export function partMarkup({ site, name, content, context }) {
	let fragments = [];
	if (site === "cloudsoup" && name === "search-index")
		fragments = searchMarkup(content);
	else if (site === "cloudforest" && name === "answer-index") {
		forestAnswerIds(content);
		return fragments;
	} else if (
		site === "cloudballoon" &&
		typeof content === "string" &&
		!content.trimStart().startsWith("<")
	) {
		fragments = questionMarkup(content, name, context);
	} else {
		if (site === "cloudforest" && name.startsWith("review-")) {
			const review =
				typeof content === "string"
					? JSON.parse(gunzipSync(Buffer.from(content, "base64")))
					: content;
			checkPositions(review);
			embeddedMarkup(review, "", fragments);
			// Check any embedded drawing or markup, even when the remaining fields are all engine data.
			return fragments;
		}
		embeddedMarkup(content, "", fragments);
	}
	if (!fragments.length) throw new Error("part holds missing or empty markup");
	return fragments;
}
