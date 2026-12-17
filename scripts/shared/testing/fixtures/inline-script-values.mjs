import assert from "node:assert/strict";

export const INERT_INLINE_NOTE =
	'<script type="text/plain">A reader\'s note</script>';

const scriptTypes = [
	["", true, true, true],
	["module", true, true, true],
	["  text/javascript  ", false, true, true],
	["TeXt/JaVaScRiPt", true, true, true],
	["text/plain", false, false, true],
	["application/json", false, false, false],
	["application/ld+json", false, false, false],
	["text/x-json-notes", false, false, false],
	["text/x-JSON-notes", false, false, true],
	["text/example", false, false, true],
];

export function* listScriptAttributes() {
	for (const [type, lawReads, publicationReads, wordsRead] of scriptTypes) {
		for (const sourceAttribute of ["", ' src="linked.js"']) {
			yield {
				attributes: ' type="' + type + '"' + sourceAttribute,
				lawReads,
				publicationReads: publicationReads && !sourceAttribute,
				wordsRead,
			};
		}
	}
}

export function* listInlineNoteInputs() {
	yield { note: "", attributes: "" };
	for (const { attributes } of listScriptAttributes())
		yield { note: INERT_INLINE_NOTE, attributes };
}

export const expectInlineFinding = ({ code, last, lines }, count, finding) => {
	assert.equal(code, 1);
	assert.match(last, count);
	assert.equal(lines.length, 2);
	assert.match(lines[0], finding);
};
