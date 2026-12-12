// Compose the review cases page from its registered cases and ending addresses.
import { E } from "../../shared/lib/escape.mjs";
import { endReviews } from "./end-reviews.mjs";
import { readReviewCases } from "./content.mjs";
import { DECK_BODY, renderBodyOpening } from "../views/body-opening.mjs";
import { CLOSE } from "../views/document-close.mjs";
import { renderFoot } from "../views/foot.mjs";
import { renderDocumentHead } from "../views/document-head.mjs";

export function reviewCases(buildStamp) {
	const { title, cases, ends } = readReviewCases();
	const sections = [...new Set(cases.map((row) => row.group))].map(
		(group) =>
			'<section class="plank"><h2>' +
			E(group) +
			"</h2>" +
			cases
				.filter((row) => row.group === group)
				.map(
					(row) =>
						// a case of another product opens in a new tab, as every link that leaves its product does
						'<article><h3><a href="' +
						E(
							row.state.startsWith("?") ? "index.html" + row.state : row.state,
						) +
						'"' +
						(row.state.startsWith("?")
							? ""
							: ' target="_blank" rel="noopener"') +
						">" +
						E(row.id) +
						" · " +
						E(row.title) +
						"</a></h3>" +
						(row.words
							? "<blockquote>" +
								E(row.words) +
								"</blockquote><p>" +
								E(row.source) +
								"</p>"
							: "") +
						"<p>" +
						E(row.verdict) +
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
				E(game) +
				"</th><td>" +
				seats +
				"</td><td>" +
				E(end) +
				"</td><td>" +
				endReviews
					.filter(
						(row) =>
							row.game === game && row.seats === seats && row.end === end,
					)
					.map(
						(row) =>
							'<a href="index.html' +
							E(row.state) +
							'">' +
							E(row.outcome) +
							"</a>",
					)
					.join(" · ") +
				"</td></tr>",
		);
	return [
		renderDocumentHead({ title: E(title), description: E(title) }),
		renderBodyOpening(DECK_BODY, "common.skip"),
		'<main id="main" class="sheet"><header class="sheet-head"><h1>' +
			E(title) +
			"</h1></header>",
		...sections,
		'<section class="plank"><h2>' +
			E(ends.title) +
			"</h2><table><thead><tr>" +
			ends.columns
				.map((label) => '<th scope="col">' + E(label) + "</th>")
				.join("") +
			"</tr></thead><tbody>",
		...rows,
		"</tbody></table></section></main>",
		renderFoot({ isAboutLink: true, buildStamp }),
		CLOSE,
	].join("");
}
