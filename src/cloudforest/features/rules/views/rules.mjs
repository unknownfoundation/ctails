// The rules page and in-play reading share the wording and configured values.
import { renderRulePicture } from "./rule-pictures.mjs";
import { buildRuleSource } from "../engine/rule-fields.mjs";
import { findRuleSheetProblems } from "../engine/rule-sheet.mjs";

const FLASH_TIMER_LINE = "rules.flash.timer";
const renderActionWord = (label, renderWord) =>
	`<strong>${renderWord(label)}</strong>`;

// The rules link and the built reading use the same filename so each game always names its own page.
export const resolveRulesFileName = (game) => `rules-${game}.html`;

// one rule line of a game with its values filled, for a page that shows a rule beside its card
export function renderGameRuleLine({ game, key, book, markup }) {
	const { renderWord, buildRuleParameters } = markup;
	return renderRuleLine(
		key,
		buildRuleParameters({
			game,
			book,
			renderActionWord: (label) => renderActionWord(label, renderWord),
		}),
		markup,
	);
}

export function requireValidRulesSheetWords(ruleSheetWords) {
	const sheetFindings = findRuleSheetProblems(ruleSheetWords);
	if (sheetFindings.length) throw new Error(sheetFindings.join("\n"));
}

export function renderRulesSheet({ gameId, book, services, markup }) {
	const { ruleSections, buildRuleParameters, renderWord } = markup;
	const { lead, sections } = ruleSections[gameId];
	const values = buildRuleParameters({
		game: gameId,
		book,
		renderActionWord: (label) => renderActionWord(label, renderWord),
		services,
	});
	return (
		'<p class="rules-lead">' +
		renderRuleLine(lead, values, markup) +
		'</p><div class="rules-sections">' +
		sections
			.map((group) =>
				renderRuleSection({
					section: group,
					ruleParameters: values,
					game: gameId,
					book,
					markup,
				}),
			)
			.join("") +
		"</div>"
	);
}

export function renderRulesReading(game, ruleBook, markup) {
	const rule = ruleBook.games[game];
	const standard =
		'<div class="rules-body"' +
		(rule.listKits ? " data-collect-default" : "") +
		">" +
		renderRulesSheet({
			gameId: game,
			book: ruleBook,
			services: undefined,
			markup,
		}) +
		"</div>";
	if (!rule.listKits) return standard;
	const variants = rule.listKits.filter(
		({ services }) => services !== rule.defaultListEntries,
	);
	return (
		variants
			.map(
				({ services }) =>
					`<span class="collect-list-choice" id="services-${services}" aria-hidden="true"></span><div class="rules-body">${renderRulesSheet({ gameId: game, book: ruleBook, services, markup })}</div>`,
			)
			.join("") + standard
	);
}

function renderRuleLine(
	key,
	ruleParameters,
	{ buildRuleSlots, renderWordSpan },
) {
	const { values, sources } = buildRuleSlots(key, ruleParameters);
	return renderWordSpan(key, values, { sources });
}

function renderRuleSection({
	section: { heading, lines },
	ruleParameters,
	game,
	book,
	markup,
}) {
	const { renderWord, renderClockReading } = markup;
	const key = `rules.heading.${heading}`;
	const entries = lines.map(({ word, picture }) => {
		const clocks =
			word === FLASH_TIMER_LINE
				? " " +
					book.shared.timer.choices
						.map((seconds, index) =>
							renderClockReading(
								seconds,
								buildRuleSource(`shared.timer.choices[${index}]`),
							),
						)
						.join(" ")
				: "";
		const illustration =
			picture === undefined
				? ""
				: '<span class="rule-picture" aria-hidden="true">' +
					renderRulePicture({ markup, picture, game, book }) +
					"</span>";
		return (
			"<li>" +
			illustration +
			'<span class="rule-copy">' +
			renderRuleLine(word, ruleParameters, markup) +
			clocks +
			"</span></li>"
		);
	});
	return (
		'<section><h3 data-label="' +
		key +
		'">' +
		renderWord(key) +
		"</h3><ul>" +
		entries.join("") +
		"</ul></section>"
	);
}
