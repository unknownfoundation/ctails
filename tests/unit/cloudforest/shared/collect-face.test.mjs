// The list draw names its matched row without changing the order of the target services.

import { readTableProofSource as readOwnedSource } from "../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderCollectAim } from "../../../../src/cloudforest/shared/collect-face.mjs";
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";

const SPAN_CLASS_CORNER_FIELD_PATTERN =
	/<span class="corner">(.*?)<\/span><span class="field">/;
const CLASS_RANK_PATTERN = /^<b class="rank"[^>]*>★<\/b>$/;

it("preserves service order and marks only the matched list entry", () => {
	const html = renderCollectAim(["s3", "ebs"], [false, true], {
		service: (id) => ({ tile: "<svg/>", service: id }),
		formatWord: (key, { service }) => `${key} ${service}`,
		escape: String,
	});
	assert.equal(
		html,
		'<li><svg/><span class="visually-hidden">collect.unmatched s3</span></li><li data-matched><svg/><span class="visually-hidden">collect.matched ebs</span></li>',
	);
});

{
	startPageInputs();

	const app = new URL("../../../../src/cloudforest/", import.meta.url);

	const read = readOwnedSource;

	it("a joker’s corner is a star alone, on Last card and Collect, while its spoken name stays Joker", async () => {
		const words = readSourceRecord(read("locales/card.mjs"));
		assert.equal(words.jokerMark, "★");
		const { renderLastCardFace: lastCardFace } = await import(
			resolveSourceUrl(new URL("shared/last-card-face.mjs", app))
		);
		const { renderCollectFace } = await import(
			resolveSourceUrl(new URL("shared/collect-face.mjs", app))
		);
		const word = (key) =>
			({ "card.jokerMark": "★", "card.joker": "Joker" })[key] ?? key;
		const formatHtmlText = (text) => String(text);
		const last = lastCardFace(
			{ id: "j1", rank: "joker", kind: "joker", artId: "moth" },
			{
				deck: { playSuits: ["cone", "leaf"] },
				rule: {},
				formatWord: word,
				formatSuitWord: () => "card.jokerArt.moth",
				escape: formatHtmlText,
			},
		);
		const collect = renderCollectFace(
			{ id: "j2", kind: "joker", rank: "joker", artId: "moth" },
			{ formatWord: word, formatSuitWord: () => "", escape: formatHtmlText },
		);
		for (const face of [last, collect]) {
			const corner = face.match(SPAN_CLASS_CORNER_FIELD_PATTERN)[1];
			assert.match(corner, CLASS_RANK_PATTERN);
		}
	});
}
