// The setup step and in-play window use the same reading and the same configured values.
import { renderClockReading } from "../../../pages/figures.mjs";
import { ruleBook } from "../../../pages/page-data.mjs";
import { renderRulePicture } from "./rule-pictures.mjs";
import { T, wordSpan, ruleSheetWords } from "../../../pages/locales.mjs";
import {
	prepareRuleParameters,
	getRuleSlots,
} from "../../../pages/rule-parameters.mjs";
import { buildRuleSource } from "./rule-fields.mjs";
import { findRuleSheetProblems } from "./rule-sheet.mjs";
import { RULE_SECTIONS } from "../../../pages/content.mjs";

const FLASH_TIMER_LINE = "rules.flash.timer";
const renderActionWord = (label) => "<strong>" + T(label) + "</strong>";

// The rules link and the built reading use the same filename so each game always names its own page.
export const resolveRulesFileName = (game) => "rules-" + game + ".html";

// one rule line of a game with its values filled, for a page that shows a rule beside its card
export function renderGameRuleLine(game, key, book = ruleBook) {
	return renderRuleLine(
		key,
		prepareRuleParameters(game, book, renderActionWord),
	);
}

export function validateRulesSheetWords() {
	const sheetFindings = findRuleSheetProblems(ruleSheetWords);
	if (sheetFindings.length) throw new Error(sheetFindings.join("\n"));
}

export function renderRulesSheet(gameId, book = ruleBook, services) {
	const { lead, sections } = RULE_SECTIONS[gameId];
	const values = prepareRuleParameters(
		gameId,
		book,
		renderActionWord,
		services,
	);
	return (
		'<p class="r-lead">' +
		renderRuleLine(lead, values) +
		'</p><div class="r-sections">' +
		sections
			.map((group) => renderRuleSection(group, values, gameId, book))
			.join("") +
		"</div>"
	);
}

export function renderRulesReading(game) {
	const rule = ruleBook.games[game];
	const standard =
		'<div class="r-body"' +
		(rule.listKits ? " data-collect-default" : "") +
		">" +
		renderRulesSheet(game) +
		"</div>";
	if (!rule.listKits) return standard;
	const variants = rule.listKits.filter(
		({ services }) => services !== rule.defaultListEntries,
	);
	return (
		variants
			.map(
				({ services }) =>
					`<span class="collect-list-choice" id="services-${services}" aria-hidden="true"></span><div class="r-body">${renderRulesSheet(game, ruleBook, services)}</div>`,
			)
			.join("") + standard
	);
}

function renderRuleLine(key, ruleParameters) {
	const { values, sources } = getRuleSlots(key, ruleParameters);
	return wordSpan(key, values, sources);
}

function renderRuleSection({ heading, lines }, ruleParameters, game, book) {
	const key = "rules.heading." + heading;
	const entries = lines.map(({ word, picture }) => {
		const clocks =
			word === FLASH_TIMER_LINE
				? " " +
					book.shared.timer.choices
						.map((seconds, index) =>
							renderClockReading(
								seconds,
								buildRuleSource("shared.timer.choices[" + index + "]"),
							),
						)
						.join(" ")
				: "";
		const illustration =
			picture === undefined
				? ""
				: '<span class="rule-picture" aria-hidden="true">' +
					renderRulePicture(picture, game, book) +
					"</span>";
		return (
			"<li>" +
			illustration +
			'<span class="rule-copy">' +
			renderRuleLine(word, ruleParameters) +
			clocks +
			"</span></li>"
		);
	});
	return (
		'<section><h3 data-label="' +
		key +
		'">' +
		T(key) +
		"</h3><ul>" +
		entries.join("") +
		"</ul></section>"
	);
}
