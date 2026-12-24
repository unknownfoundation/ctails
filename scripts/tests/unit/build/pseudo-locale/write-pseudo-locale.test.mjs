import assert from "node:assert/strict";
import { it } from "node:test";
import {
	resolvePseudoLocale,
	formatPseudoWords,
} from "../../../../build/pseudo-locale/write-pseudo-locale.mjs";

const PSEUDO_MARKED_WORD_PATTERN = /^⟦.+⟧$/;

it("marks words and separators, rotates slots outside the marks, and distinguishes even identical plural forms", () => {
	const text = formatPseudoWords("{a} words → {b}: {c}{a}");

	assert.deepEqual(text.match(/\{\w+\}/g), ["{b}", "{c}", "{a}", "{a}"]);
	assert.equal(text.replace(/⟦[^⟧]+⟧|\{\w+\}|\s/g, ""), "");

	const words = resolvePseudoLocale(
		{ n: { one: "{n}", many: "{n}" }, lines: ["Next"], _: "note" },
		"src/sample/locales/a.json",
	);

	assert.notEqual(words.n.one, words.n.many);
	assert.match(words.lines[0], PSEUDO_MARKED_WORD_PATTERN);
	assert.equal(words._, "note");
});

it("preserves family addresses and ordering keys while marking visible words in slot order", () => {
	const file = "src/shared/locales/about.mjs";
	const annotations = "_annotations";
	const source = {
		order: ["foot", "about"],
		foot: {
			makerAddress: "https://example.test/",
			owner: "{name} Example {role}",
		},
		about: "{name}",
		[annotations]: ["Kept note"],
	};
	assert.deepEqual(
		resolvePseudoLocale(source, file, { familyAbout: file, reorder: false }),
		{
			order: source.order,
			foot: {
				makerAddress: source.foot.makerAddress,
				owner: "{name} ⟦E⟧ {role}",
			},
			about: "{name}",
			[annotations]: source[annotations],
		},
	);
	assert.equal(
		resolvePseudoLocale(source, "src/demo/locales/about.mjs", {
			familyAbout: file,
		}).foot.owner,
		"{role} ⟦E⟧ {name}",
	);
});
