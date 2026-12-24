// The family About reads Sunset’s checked description, references and credits.

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";
import { renderMakerLink } from "../../../shared/windows/render-maker-link.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";

function renderProductDescription({ record, renderLabelledWord, renderWord }) {
	const renderEntryField = (key) =>
		`<span data-field="${formatHtmlText(record.ref)}.${key}">${formatHtmlText(record[key])}</span>`;
	const separator = renderLabelledWord("page.separator", {
		attrs: ' class="sep"',
	});
	return `<p>${renderWord("page.pair", undefined, { first: renderEntryField("name"), separator, last: renderEntryField("tagline") })}</p>`;
}

function renderReferenceFacts({
	checkedDay,
	checkedDayField,
	record,
	renderLabelledWord,
	renderDay,
	renderAwsReference,
}) {
	const checked = renderLabelledWord("credits.checked", {
		tag: "p",
		fill: { date: renderDay(checkedDay, checkedDayField) },
		sources: { date: { day: { field: checkedDayField } } },
	});
	const links = [
		renderAwsReference(record.aws.lifecycle_changes, "attribution.lifecycle"),
		renderAwsReference(record.aws.documentation, "credits.documentation"),
		renderAwsReference(record.aws.glossary, "attribution.glossary"),
	];
	return `${checked}<div class="source-links">${links.join(" ")}</div>`;
}

export function renderAbout(markup) {
	const {
		about,
		product,
		renderLabelledWord,
		renderAboutCredits,
		renderOutwardLink,
	} = markup;
	const body = renderAboutBody({
		about,
		product,
		label: renderLabelledWord,
		description: renderProductDescription(markup),
		facts: renderReferenceFacts(markup),
		credits: renderAboutCredits(),
		maker: renderMakerLink(
			about.foot.makerAddress,
			renderLabelledWord,
			renderOutwardLink,
		),
	});
	return renderReadingSheet({
		id: "about",
		heading: renderLabelledWord("about.project"),
		close: renderLabelledWord("common.close"),
		body,
		initiallyOpen: true,
	});
}
