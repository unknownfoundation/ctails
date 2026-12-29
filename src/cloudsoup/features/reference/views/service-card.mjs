// A service's card leads from its definition through the decisions a reader makes.
import { MARKS_CLASS } from "../consts/reference-selectors.mjs";
import { renderNamedReplacement } from "../../../shared/replacement-markup.mjs";
import { renderSourceGroup } from "../../../../shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { ICON_PLATE_PIXELS } from "../consts/icon-sizes.mjs";
import { LINE_KIND_PICTURE } from "../../../consts/record-kinds.mjs";
import { renderPanelKindMark } from "./kind-mark.mjs";
import { renderDetailSection } from "./section.mjs";

// the parts of a card's ids: its name, its closing parts' notes, its figures

const NAME = "name";

const CLOSING = "closing";

const buildRetirementMarkup = ({
	buildDomId,
	renderField,
	renderFieldDay,
	renderLabelledWord,
	renderSourceNamedByField,
	renderSunsetSource,
	renderDrawing,
	renderStatusMark,
}) => {
	const renderNoteDates = (selectedDates, separatorWord) => {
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
	};

	const renderReplacement = (note) =>
		note.replacement
			? renderNamedReplacement(note.replacement, {
					renderDrawing,
					renderLabelledWord,
					renderField,
				})
			: "";
	// The note links only to its entry on Cloud Sunset, which holds the AWS page the retirement stands on; the card's own
	// links to AWS pages are in the source list. Where the card's
	// notes lead to more than one entry, each link is named by the part that retires, in the name its entry carries, so no
	// two links of the card are named alike.
	const renderRetirementLinks = (source) => {
		if (!source) return "";
		const link = source.isNamedByField
			? renderSourceNamedByField(source.address, source.name)
			: renderSunsetSource(source.address, source.name);
		return renderSourceGroup(link, { variant: " card-link" });
	};

	const renderRetirementNote = ({
		note,
		name: partName,
		dates,
		dateSeparator,
		source,
	}) => {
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
	};

	const renderPartNotes = (card) => {
		if (!card.partNotes.length) return "";
		const rows = card.partNotes.map((note) => {
			const id = buildDomId(card.id, `${CLOSING}-${note.id}`);
			const name = renderField(note.name, { attrs: ' class="part-name"' });
			const link = note.entry ? renderSunsetSource(note.entry, note.name) : "";
			return `<li class="retire is-part" id="${id}">${name} ${renderStatusMark(note.status)}${renderReplacement(note)}${link}</li>`;
		});
		return `\n<ul class="retire-parts">\n${rows.join("\n")}\n</ul>`;
	};

	return { renderPartNotes, renderRetirementNote };
};

// The name once, in ink on its plate; where it unfolds, the initials of its words set inside it, so the entrance can
// unfold the words from them without a row of its own.
const renderExpandedName = (card, expansion) => {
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
};

const buildCardHeadingView = ({
	renderField,
	renderCheckedDate,
	buildDomId,
	renderDrawing,
	renderServiceIcon,
	renderStatementLine,
	renderFormerNames,
	buildBowl,
	renderRetirementNote,
}) => {
	const renderBowl = (card) => {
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
		return renderDrawing("bowl", { inBowl: letterMarkup, escaped });
	};
	// The picture's text reserves a place for its drawing.
	const renderPicture = (card, pagePath) => {
		if (!card.pictures.length) return "";
		return `<div class="pictures"><div class="pictures-text">${card.pictures.map((line) => renderStatementLine(line, { at: pagePath, className: LINE_KIND_PICTURE })).join("")}</div></div>`;
	};
	const renderServicePlate = (card, pagePath, nameMarkup) =>
		`<div class="plate">${renderServiceIcon(card, ICON_PLATE_PIXELS, pagePath)}${nameMarkup}</div>`;

	const renderGroupTab = (group) =>
		`${renderField(group.name, { tag: "h2", attrs: ' class="soup-tabs"' })}`;

	const renderCardMascot = (card) =>
		`<div class="card-mascot">${renderBowl(card)}${renderCheckedDate(card.checkedOn)}</div>`;

	const renderDefinitions = (definitionsMarkup, formerNames) =>
		`<div class="definitions">${renderPanelKindMark("what")}${definitionsMarkup}${formerNames}</div>`;

	const renderCardHeading = (
		card,
		{ heading, retirementNotes, expansion, at: pagePath, group },
	) => {
		const {
			definitions,
			hasName,
			hasIdenticalName,
			marksShortName,
			hasExpansion,
			shortId,
		} = heading;
		const definitionsMarkup = definitions
			.map(({ record, kind }) =>
				renderStatementLine(record, { at: pagePath, className: kind }),
			)
			.join("");
		const lettering = marksShortName
			? `<span data-field="${formatHtmlText(card.shortName.ref)}">${renderExpandedName(card, expansion)}</span>`
			: renderExpandedName(card, expansion);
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
		const nameMarkup = hasName
			? `<h1 id="${buildDomId(card.id, NAME)}" tabindex="-1"${description}>${name}</h1>${alias}`
			: "";
		return `<header class="head service-head"><div class="masthead"><div class="title-row">${renderServicePlate(card, pagePath, nameMarkup)}</div>${renderGroupTab(group)}</div>${retirementNotes.map(renderRetirementNote).join("")}${renderCardMascot(card)}
${renderDefinitions(definitionsMarkup, formerNames)}${renderPicture(card, pagePath)}</header>`;
	};
	return renderCardHeading;
};

export const buildServiceCard = ({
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
	renderDrawing,
	renderServiceIcon,
	renderStatusMark,
	renderStatementLine,
	renderPanel,
	renderUseSections,
	renderSourceList,
	renderFormerNames,
	buildBowl,
}) => {
	const NUMBERS = "numbers";

	const { renderPartNotes, renderRetirementNote } = buildRetirementMarkup({
		buildDomId,
		renderField,
		renderFieldDay,
		renderLabelledWord,
		renderSourceNamedByField,
		renderSunsetSource,
		renderDrawing,
		renderStatusMark,
	});
	const renderCardHeading = buildCardHeadingView({
		renderField,
		renderCheckedDate,
		buildDomId,
		renderDrawing,
		renderServiceIcon,
		renderStatementLine,
		renderFormerNames,
		buildBowl,
		renderRetirementNote,
	});

	const renderNumberValue = (figure) => {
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
	};

	const renderNumbers = (card, { tracks, figures, heading }) => {
		if (!figures.length) return "";
		const id = buildDomId(card.id, NUMBERS);
		const renderNumberTile = ({ figure, anchors }) =>
			`<li class="pair figure-tile" data-level="${figure.level}" data-facts="${formatHtmlText(figure.facts.join(" "))}">${anchors.map((anchor) => `<span id="${anchor}"></span>`).join("")}${renderField(figure.label, { tag: "h4", attrs: ' class="pair-name"' })}${renderNumberValue(figure)}${figure.condition ? renderConditionField(figure.value, figure.condition, { tag: "p", attrs: ' class="condition fig-cond"' }) : ""}${figure.of.length ? `<p class="figure-of">${formatWordList(figure.of.map((name) => renderField(name)))}</p>` : ""}</li>`;
		return renderDetailSection({
			id,
			heading,
			title: renderLabelledWord("panel.facts"),
			attrs: ' class="section facts"',
			body: `<ul class="pairs figures" data-wide-columns="${tracks}">${figures.map(renderNumberTile).join("")}</ul>`,
		});
	};

	const renderSectionMarks = (present, nameLabel) =>
		present.length
			? `<nav class="${MARKS_CLASS}"${nameLabel}><ul>${present.map(({ panelKind, id, label }) => `<li><a data-kind="${panelKind}" href="#${id}">${renderPanelKindMark(panelKind)}${renderLabelledWord(label)}</a></li>`).join("")}</ul></nav>`
			: "";
	const renderServiceCard = ({ card, pagePath, article }) => {
		const {
			group: serviceGroup,
			heading,
			retirementNotes,
			numbers,
			expansion,
			present,
			useSections,
			cost,
			otherPanels,
			sources,
		} = article;
		const nameId = buildDomId(card.id, NAME);
		const nameLabel = heading.hasName ? ` aria-labelledby="${nameId}"` : "";
		const marks = renderSectionMarks(present, nameLabel);
		return `<article class="soup-service${present.length ? "" : " brief"}" id="${buildDomId(card.id)}" data-group="${formatHtmlText(card.group)}" data-cycle="${groupCycleById.get(card.group)}"${nameLabel}>
${marks}<div class="card-columns"><div class="column-main">${renderCardHeading(card, { heading, retirementNotes, expansion, at: pagePath, group: serviceGroup })}${renderPartNotes(card)}
${renderUseSections(useSections, card, pagePath)}${otherPanels.map((entry) => renderPanel(entry, card, pagePath)).join("")}${renderNumbers(card, numbers)}${cost ? renderPanel(cost, card, pagePath) : ""}${renderSourceList(sources, card.id)}</div></div></article>`;
	};

	return { renderServiceCard, renderRetirementNote };
};
