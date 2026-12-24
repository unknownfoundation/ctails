// The list draw names its matched row without changing the order of the target services.

import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import {
	renderCollectFace as collectFace,
	renderCollectAim,
} from "../../../../src/cloudforest/shared/collect-face.mjs";
import { formatSuitWord } from "../../../../src/cloudforest/shared/suit-words.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { readTableProofSource as readOwnedSource } from "../../../support/cloudforest/read-table-page-source.mjs";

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

it("keeps a blank-named Collect service's icon, rank and suit, and its matched status", () => {
	readPageInputs();
	const entry = { service: "", tile: "<svg/>" };
	const formatWord = (key, values) =>
		readSiteWord(key).replace(
			/\{(\w+)\}/g,
			(match, slot) => values?.[slot] ?? match,
		);
	const face = collectFace(
		{ id: "p", kind: "number", rank: "4", suit: "cone", service: "amazon-s3" },
		{ service: entry, formatWord, formatSuitWord, escape: String },
	);
	assert.ok(face.includes('aria-label="4 Cone"'));
	assert.ok(face.includes("<svg/>"));
	assert.equal(
		renderCollectAim(["amazon-s3", "amazon-s3"], [false, true], {
			service: () => entry,
			formatWord,
			escape: String,
		}),
		'<li><svg/><span class="visually-hidden">Open</span></li><li data-matched><svg/><span class="visually-hidden">Filled</span></li>',
	);
});

{
	readPageInputs();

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
				effect: null,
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
