// A service's card leads from its definition through the decisions a reader makes.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_PLATE_PIXELS } from "../consts/icon-sizes.mjs";
import { LINE_KIND_PICTURE } from "../consts/record-kinds.mjs";
import { buildCardFacts } from "../engine/card-facts.mjs";
import { buildCardHeading } from "../engine/card-heading.mjs";
import { buildNameExpansion } from "../engine/name-expansion.mjs";
import { buildRetirementNotes } from "../engine/retirement-notes.mjs";
import { renderPanelKindMark } from "./kind-mark.mjs";
import { renderDetailSection } from "./section.mjs";

// the parts of a card's ids: its name, its closing parts' notes, its figures

const NAME = "name";
const CLOSING = "closing";

function buildRetirementMarkup({
	buildDomId,
	renderField,
	renderFieldDay,
	renderLabelledWord,
	renderSourceNamedByField,
	renderSunsetSource,
	drawing,
	renderStatusMark,
}) {
	function renderNoteDates(selectedDates, separatorWord) {
		if (!selectedDates.length) return "";
		const dates = selectedDates.map(([word, day]) =>
			renderLabelledWord(word, {
				fill: { date: renderFieldDay(day) },
				sources: { date: { day: { field: day.ref } } },
			}),
		);
		const separator = separatorWord
			? ` ${renderLabelledWord(separatorWord)} `
			: "";
		return ` <span class="retire-dates">${dates.join(separator)}</span>`;
	}

	const renderReplacement = (note) =>
		note.replacement
			? ` <span class="replacement">${drawing("arrow-to-replacement")}<span>${renderLabelledWord("row.moveTo", { attrs: ' class="visually-hidden"' })} ${renderField(note.replacement)}</span></span>`
			: "";
	// The note links only to its entry on Cloud Sunset, which holds the AWS page the retirement stands on; the card's own
	// links to AWS pages are in the source list. Where the card's
	// notes lead to more than one entry, each link is named by the part that retires, in the name its entry carries, so no
	// two links of the card are named alike.
	function renderRetirementLinks(source) {
		if (!source) return "";
		const link = source.isNamedByField
			? renderSourceNamedByField(source.address, source.name)
			: renderSunsetSource(source.address, source.name);
		return `<span class="source-links card-link">${link}</span>`;
	}

	function renderRetirementNote({
		note,
		name: partName,
		dates,
		dateSeparator,
		source,
	}) {
		const name = partName
			? `${renderField(partName, { attrs: ' class="part-name"' })} `
			: "";
		const description = renderField(note.summary, {
			attrs: ' class="part-what"',
		});
		const summary = `<span class="retire-summary">${renderStatusMark(note.status)}${renderReplacement(note)}</span>`;
		const foot =
			renderNoteDates(dates, dateSeparator) + renderRetirementLinks(source);
		return `<p class="retire">${name}${description}${summary}${foot ? `<span class="retirement-foot">${foot}</span>` : ""}</p>`;
	}

	function renderPartNotes(card) {
		if (!card.partNotes.length) return "";
		const rows = card.partNotes.map((note) => {
			const id = buildDomId(card.id, `${CLOSING}-${note.id}`);
			const name = renderField(note.name, { attrs: ' class="part-name"' });
			const link = note.entry ? renderSunsetSource(note.entry, note.name) : "";
			return `<li class="retire is-part" id="${id}">${name} ${renderStatusMark(note.status)}${renderReplacement(note)}${link}</li>`;
		});
		return `\n<ul class="retire-parts">\n${rows.join("\n")}\n</ul>`;
	}

	return { renderPartNotes, renderRetirementNote };
}

function buildCardHeadingView({
	renderField,
	renderCheckedDate,
	buildDomId,
	drawing,
	renderServiceIcon,
	renderStatementLine,
	renderFormerNames,
	buildBowl,
	renderRetirementNote,
}) {
	function renderBowl(card) {
		const { placed, escapedLetter, nameSource } = buildBowl(card);
		const fieldReference = formatHtmlText(nameSource);
		const renderLetterAttributes = ({ letter, index }, position) =>
			`data-unfold-field="${fieldReference}" data-letter-index="${position}"${letter.length > 1 ? ` data-field="${fieldReference}.expansion_words[${index}].letters"` : ""}`;
		const letterMarkup = placed
			.map(
				(placedLetter, i) =>
					`<text x="${placedLetter.x}" ${renderLetterAttributes(placedLetter, i)} y="${placedLetter.y}"${placedLetter.transform ? ` transform="${placedLetter.transform}"` : ""}>${formatHtmlText(placedLetter.letter)}</text>`,
			)
			.join("");
		const escaped = escapedLetter
			? `<text class="print-blue bowl-letter" ${renderLetterAttributes(escapedLetter, placed.length)} transform="${escapedLetter.transform}">${formatHtmlText(escapedLetter.letter)}</text>`
			: "";
		return drawing("bowl", { inBowl: letterMarkup, escaped });
	}

	// The name once, in ink on its plate; where it unfolds, the initials of its words set inside it, so the entrance can
	// unfold the words from them without a row of its own.
	function renderExpandedName(card) {
		const expansion = buildNameExpansion(card);
		if (!expansion) return formatHtmlText(card.name.text);
		const words = expansion.words.map((segments) => {
			const markup = segments
				.map((segment) => {
					if (segment.kind === "plain") return formatHtmlText(segment.text);
					return `<span class="${segment.kind === "letter" ? "display-letter" : "display-remainder"}">${formatHtmlText(segment.text)}</span>`;
				})
				.join("");
			return `<span class="display-word">${markup}</span>`;
		});
		return `${expansion.lead ? `<span class="display-lead">${formatHtmlText(expansion.lead)}</span>` : ""}${words.join(" ")}${formatHtmlText(expansion.tail)}`;
	}

	function renderCardHeading(card, { area, at: pagePath, group }) {
		const {
			definitions,
			hasIdenticalName,
			marksShortName,
			hasExpansion,
			shortId,
		} = buildCardHeading(card, area);
		const definitionsMarkup = definitions
			.map(({ record, kind }) =>
				renderStatementLine(record, { at: pagePath, className: kind }),
			)
			.join("");
		const lettering = marksShortName
			? `<span data-field="${formatHtmlText(card.shortName.ref)}">${renderExpandedName(card)}</span>`
			: renderExpandedName(card);
		const name = hasExpansion
			? renderField(card.name, { attrs: ' class="visually-hidden"' }) +
				`<span aria-hidden="true" data-field="${formatHtmlText(card.name.ref)}">${lettering}</span>`
			: `<span data-field="${formatHtmlText(card.name.ref)}">${lettering}</span>`;
		const description = hasIdenticalName
			? ""
			: ` aria-describedby="${shortId}"`;
		const alias = hasIdenticalName
			? ""
			: renderField(card.shortName, {
					attrs: ` id="${shortId}" class="visually-hidden"`,
				});
		const formerNames = renderFormerNames(card, {
			tag: "p",
			attrs: ' class="former-name"',
		});
		return `<header class="head service-head"><div class="masthead"><div class="title-row"><div class="plate">${renderServiceIcon(card, ICON_PLATE_PIXELS, pagePath)}<h1 id="${buildDomId(card.id, NAME)}" tabindex="-1"${description}>${name}</h1>${alias}</div></div>${renderField(group.name, { tag: "h2", attrs: ' class="soup-tabs"' })}</div>${buildRetirementNotes(card).map(renderRetirementNote).join("")}<div class="card-mascot">${renderBowl(card)}${renderCheckedDate(card.checkedOn)}</div>
<div class="definitions">${renderPanelKindMark("what")}${definitionsMarkup}${formerNames}</div>${renderPicture(card, pagePath)}</header>`;
	}

	// The name remains readable when a feature has no corresponding entry in the register.
	// The picture's text reserves a place for its drawing.
	function renderPicture(card, pagePath) {
		if (!card.pictures.length) return "";
		return `<div class="pictures"><div class="pictures-text">${card.pictures.map((line) => renderStatementLine(line, { at: pagePath, className: LINE_KIND_PICTURE })).join("")}</div></div>`;
	}
	return renderCardHeading;
}

export function buildServiceCard({
	renderConditionField,
	renderField,
	renderFieldDay,
	renderCheckedDate,
	buildDomId,
	renderLabelledWord,
	formatWordList,
	groupCycleById,
	renderSourceNamedByField,
	renderSunsetSource,
	drawing,
	renderServiceIcon,
	renderStatusMark,
	renderStatementLine,
	renderPanel,
	renderUseSections,
	renderSourceList,
	renderFormerNames,
	buildBowl,
}) {
	const NUMBERS = "numbers";

	const { renderPartNotes, renderRetirementNote } = buildRetirementMarkup({
		buildDomId,
		renderField,
		renderFieldDay,
		renderLabelledWord,
		renderSourceNamedByField,
		renderSunsetSource,
		drawing,
		renderStatusMark,
	});
	const renderCardHeading = buildCardHeadingView({
		renderField,
		renderCheckedDate,
		buildDomId,
		drawing,
		renderServiceIcon,
		renderStatementLine,
		renderFormerNames,
		buildBowl,
		renderRetirementNote,
	});

	function renderNumberValue(figure) {
		const attributes = ' class="figure-value"';
		const unit = figure.unitLabel;
		if (!unit)
			return renderField(figure.value, { tag: "p", attrs: attributes });
		return renderLabelledWord("format.figureUnit", {
			tag: "p",
			attrs: attributes,
			fill: { figure: renderField(figure.value), unit: renderField(unit) },
			sources: {
				figure: { field: figure.value.ref },
				unit: { field: unit.ref },
			},
		});
	}

	function renderNumbers(card) {
		if (!card.numbers.length) return "";
		const id = buildDomId(card.id, NUMBERS);
		const { tracks, figures } = buildCardFacts(card);
		const renderNumberTile = ({ figure, anchors }) =>
			`<li class="pair figure-tile" data-level="${figure.level}" data-facts="${formatHtmlText(figure.facts.join(" "))}">${anchors.map((anchor) => `<span id="${anchor}"></span>`).join("")}${renderField(figure.label, { tag: "h4", attrs: ' class="pair-name"' })}${renderNumberValue(figure)}${figure.condition ? renderConditionField(figure.value, figure.condition, { tag: "p", attrs: ' class="condition fig-cond"' }) : ""}${figure.of.length ? `<p class="figure-of">${formatWordList(figure.of.map((name) => renderField(name)))}</p>` : ""}</li>`;
		return renderDetailSection({
			id,
			title: renderLabelledWord("panel.facts"),
			attrs: ' class="section facts"',
			body: `<ul class="pairs figures" data-wide-columns="${tracks}">${figures.map(renderNumberTile).join("")}</ul>`,
		});
	}

	// A statement has one public target. Its first rendered field owns it, even when the same field labels another element.
	function renderStatementTargets(markup) {
		const claimed = new Set();
		return markup.replace(
			/data-field="cloudsoup\/areas\/[^"]+?\.json#services\[id=([^\]]+)\]\.statements\[id=([^\]]+)\]\.claim"/g,
			(attribute, service, statement) => {
				const id = buildDomId(`${service}/${statement}`);
				if (claimed.has(id)) return attribute;
				claimed.add(id);
				return `${attribute} id="${id}"`;
			},
		);
	}

	function renderServiceCard({ card, area, pagePath, article }) {
		const {
			group: serviceGroup,
			present,
			choosing,
			cost,
			otherPanels,
			pagesStoodOn,
			costId,
		} = article;
		const costPanel = cost?.records.length
			? renderPanel(cost, card, pagePath)
			: "";
		const nameId = buildDomId(card.id, NAME);
		const marks = present.length
			? `<nav class="marks" aria-labelledby="${nameId}"><ul>${present.map(({ panelKind, id, label }) => `<li><a data-kind="${panelKind}" href="#${id}">${renderPanelKindMark(panelKind)}${renderLabelledWord(label)}</a></li>`).join("")}</ul></nav>`
			: "";
		const panels = otherPanels.map((entry) =>
			renderPanel(entry, card, pagePath),
		);
		return renderStatementTargets(`<article class="soup-service${present.length ? "" : " brief"}" id="${buildDomId(card.id)}" data-group="${formatHtmlText(card.group)}" data-cycle="${groupCycleById.get(card.group)}" aria-labelledby="${nameId}">
${marks}<div class="card-columns"><div class="column-main">${renderCardHeading(card, { area, at: pagePath, group: serviceGroup })}${renderPartNotes(card)}
${renderUseSections(card, pagePath, choosing)}${panels.join("")}${renderNumbers(card)}${costPanel}${renderSourceList(pagesStoodOn, card.id, { pricing: card.pricingPage, costId })}</div></div></article>`);
	}

	return { renderServiceCard };
}
