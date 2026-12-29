// Compose the review cases page from its registered cases and ending addresses.

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { readReviewCases } from "../content/content.mjs";
import { DECK_BODY, renderBodyOpening } from "../templates/body-opening.mjs";
import { DOCUMENT_CLOSE } from "../templates/document-close.mjs";
import { renderDocumentHead } from "../templates/document-head.mjs";
import { renderPageFoot } from "../templates/foot-content.mjs";
import { buildEndingReviewRows } from "./end-reviews.mjs";

export const renderReviewCases = (buildStamp, pageAssets, environment) => {
	const { title, sections: groups, ends } = readReviewCases();
	const sections = groups.map(
		({ title: group, cases }) =>
			'<section class="plank"><h2>' +
			formatHtmlText(group) +
			"</h2>" +
			cases
				.map(
					(row) =>
						// a case of another product opens in a new tab, as every link that leaves its product does
						'<article><h3><a href="' +
						formatHtmlText(row.address) +
						'"' +
						(row.isOutside ? NEW_TAB_ATTRIBUTES : "") +
						">" +
						formatHtmlText(row.id) +
						" · " +
						formatHtmlText(row.title) +
						"</a></h3>" +
						(row.words
							? "<blockquote>" +
								formatHtmlText(row.words) +
								"</blockquote><p>" +
								formatHtmlText(row.source) +
								"</p>"
							: "") +
						"<p>" +
						formatHtmlText(row.verdict) +
						"</p></article>",
				)
				.join("") +
			"</section>",
	);
	const rows = buildEndingReviewRows().map(
		({ game, seats, end, outcomes }) =>
			'<tr><th scope="row">' +
			formatHtmlText(game) +
			"</th><td>" +
			seats +
			"</td><td>" +
			formatHtmlText(end) +
			"</td><td>" +
			outcomes
				.map(
					(row) =>
						'<a href="' +
						formatHtmlText(row.address) +
						'">' +
						formatHtmlText(row.outcome) +
						"</a>",
				)
				.join(" · ") +
			"</td></tr>",
	);
	return [
		renderDocumentHead({
			environment,
			title: formatHtmlText(title),
			description: formatHtmlText(title),
		}),
		renderBodyOpening(DECK_BODY, pageAssets.bar),
		'<main id="main" class="sheet"><header class="sheet-head"><h1>' +
			formatHtmlText(title) +
			"</h1></header>",
		...sections,
		'<section class="plank"><h2 id="ending-matrix-title">' +
			formatHtmlText(ends.title) +
			'</h2><table aria-labelledby="ending-matrix-title"><thead><tr>' +
			ends.columns
				.map((label) => `<th scope="col">${formatHtmlText(label)}</th>`)
				.join("") +
			"</tr></thead><tbody>",
		...rows,
		"</tbody></table></section></main>",
		renderPageFoot({
			isAboutLink: true,
			buildStamp,
			templatePath: pageAssets.foot,
		}),
		DOCUMENT_CLOSE,
	].join("");
};
