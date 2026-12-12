// The family About reads Sunset’s checked description, references and credits.
import { renderAboutBody } from "../../../shared/views/windows/about.mjs";
import { renderMakerLink } from "../../../shared/views/windows/maker-link.mjs";
import { renderReadingSheet } from "../../../shared/views/windows/sheet.mjs";
import { SITE_CONFIG } from "../../pages/page-settings.mjs";
import {
	CHECKED_DAY,
	CHECKED_DAY_FIELD,
	ABOUT_RECORD,
} from "../../pages/read-register.mjs";
import { renderDay } from "../register/views/date-text.mjs";
import { E } from "../../../shared/lib/escape.mjs";
import { renderOutwardLink } from "../register/views/entry-sources.mjs";
import {
	usedWordKeys,
	ABOUT_WORDS,
	renderLabelledWord,
	renderWord,
} from "../../pages/locales.mjs";

import {
	renderAwsReference,
	renderAboutCredits,
} from "../../pages/about-credits.mjs";

const PRODUCT = SITE_CONFIG.productId;
function renderProductDescription() {
	const field = (key) =>
		`<span data-field="${E(ABOUT_RECORD.ref)}.${key}">${E(ABOUT_RECORD[key])}</span>`;
	const separator = renderLabelledWord("page.separator", {
		attrs: ' class="sep"',
	});
	return `<p>${renderWord("page.pair", undefined, { first: field("name"), separator, last: field("tagline") })}</p>`;
}

function renderReferenceFacts() {
	const checked = renderLabelledWord("credits.checked", {
		tag: "p",
		fill: { date: renderDay(CHECKED_DAY, CHECKED_DAY_FIELD) },
		sources: { date: { day: { field: CHECKED_DAY_FIELD } } },
	});
	const links = [
		renderAwsReference(
			ABOUT_RECORD.aws.lifecycle_changes,
			"attribution.lifecycle",
		),
		renderAwsReference(ABOUT_RECORD.aws.documentation, "credits.documentation"),
		renderAwsReference(ABOUT_RECORD.aws.glossary, "attribution.glossary"),
	];
	return checked + `<div class="source-links">${links.join(" ")}</div>`;
}

export function renderAbout() {
	const body = renderAboutBody({
		used: usedWordKeys,
		about: ABOUT_WORDS,
		product: PRODUCT,
		label: renderLabelledWord,
		description: renderProductDescription(),
		facts: renderReferenceFacts(),
		credits: renderAboutCredits(),
		maker: renderMakerLink(
			ABOUT_WORDS.foot.makerAddress,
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
