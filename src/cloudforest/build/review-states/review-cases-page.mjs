// Compose the review cases page from its registered cases and ending addresses.
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { endReviews } from "./end-reviews.mjs";
import { readReviewCases } from "../content/content.mjs";
import { DECK_BODY, renderBodyOpening } from "../templates/body-opening.mjs";
import { DOCUMENT_CLOSE } from "../templates/document-close.mjs";
import { renderPageFoot } from "../templates/foot-content.mjs";
import { renderDocumentHead } from "../templates/document-head.mjs";

export function renderReviewCases(buildStamp, pageAssets) {
	const { title, cases, ends } = readReviewCases();
	const sections = [...new Set(cases.map((row) => row.group))].map(
		(group) =>
			'<section class="plank"><h2>' +
			formatHtmlText(group) +
			"</h2>" +
			cases
				.filter((row) => row.group === group)
				.map(
					(row) =>
						// a case of another product opens in a new tab, as every link that leaves its product does
						'<article><h3><a href="' +
						formatHtmlText(
							row.state.startsWith("?") ? "index.html" + row.state : row.state,
						) +
						'"' +
						(row.state.startsWith("?") ? "" : NEW_TAB_ATTRIBUTES) +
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
	const rows = endReviews
		.filter((row) => row.outcome === "one" || row.outcome === "one-seat")
		.map(
			({ game, seats, end }) =>
				'<tr><th scope="row">' +
				formatHtmlText(game) +
				"</th><td>" +
				seats +
				"</td><td>" +
				formatHtmlText(end) +
				"</td><td>" +
				endReviews
					.filter(
						(row) =>
							row.game === game && row.seats === seats && row.end === end,
					)
					.map(
						(row) =>
							'<a href="index.html' +
							formatHtmlText(row.state) +
							'">' +
							formatHtmlText(row.outcome) +
							"</a>",
					)
					.join(" · ") +
				"</td></tr>",
		);
	return [
		renderDocumentHead({
			title: formatHtmlText(title),
			description: formatHtmlText(title),
		}),
		renderBodyOpening(DECK_BODY, "common.skip", pageAssets.bar),
		'<main id="main" class="sheet"><header class="sheet-head"><h1>' +
			formatHtmlText(title) +
			"</h1></header>",
		...sections,
		'<section class="plank"><h2>' +
			formatHtmlText(ends.title) +
			"</h2><table><thead><tr>" +
			ends.columns
				.map((label) => '<th scope="col">' + formatHtmlText(label) + "</th>")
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
}
