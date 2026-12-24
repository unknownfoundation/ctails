// recognizes a press on a nested pause control.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readPausePointer,
	readPauseOwl,
	readInteractiveTarget,
} from "../../../../../../src/cloudforest/features/table/adapters/pause-controls.mjs";

it("recognizes a press on a nested pause control", () => {
	const pause = {};
	const target = {
		closest: (selector) =>
			selector.startsWith("#pause,#lamp,#") ? pause : null,
	};
	assert.equal(readPausePointer({ target }), pause);
	assert.equal(readPausePointer({ target: {} }), undefined);
});

it("looks the owl up inside the cover it is given", () => {
	const cover = {};
	const find = (selector, scope) => ({ selector, scope });
	const owl = readPauseOwl(cover, find);
	assert.equal(owl.scope, cover);
	assert.equal(typeof owl.selector, "string");
});

it("takes the nearest native control, link, summary or editable region of the target as interactive", () => {
	const interactive = [
		"a[href]",
		"button",
		"input",
		"textarea",
		"select",
		"summary",
		"[contenteditable]",
	];
	const targetOf = (kind) => ({
		closest: (selector) =>
			selector.split(",").includes(kind) ? { kind } : null,
	});
	for (const kind of interactive)
		assert.deepEqual(readInteractiveTarget({ target: targetOf(kind) }), {
			kind,
		});
	assert.equal(readInteractiveTarget({ target: targetOf("div") }), null);
	assert.equal(readInteractiveTarget({ target: {} }), undefined);
});
