// Check that the keyboard guide presents mapped and native actions at the addresses where they work.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	keyboardDoc,
	keyboardDocOf,
} from "../../../scripts/generate/keyboard.mjs";

const REGISTRY = {
	pages: {
		"soup/a/index.html": { name: "Area A" },
		"soup/a/b/index.html": { name: "Card B" },
	},
};
const STEP = {
	keys: ["ArrowLeft", "ArrowRight"],
	action: "stepCard",
	where: "a view holds the focus",
	does: "Previous or Next",
};

describe("keyboard guide", () => {
	it("describes shared dispatch without exposing handler names or source paths", () => {
		const doc = keyboardDocOf({ keys: [STEP], browser: [] }, REGISTRY);
		assert.match(doc, /shared dispatcher/);
		assert.doesNotMatch(doc, /src\/family\/features\/keyboard\.js|stepCard/);
	});

	it("names the keys as they appear on the keyboard", () => {
		const doc = keyboardDocOf({ keys: [STEP], browser: [] }, REGISTRY);
		assert.match(doc, /`Left Arrow`, `Right Arrow`/);
	});

	it("N025 escapes a pipe in an action and leaves an empty browser binding list empty", () => {
		const mapped = {
			...STEP,
			page: "soup/a/index.html",
			does: "Previous | Next",
		};
		const doc = keyboardDocOf({ keys: [mapped], browser: [] }, REGISTRY);
		const rows = doc.split("\n").filter((line) => line.endsWith("| Product |"));
		assert.deepEqual(rows, [
			"| `Left Arrow`, `Right Arrow` | a view holds the focus | Previous \\| Next | Product |",
		]);
		assert.doesNotMatch(doc, /\| Browser \||adds browser controls/);
		assert.match(doc, /Native controls work on every page/);
	});

	it("writes a global key once and omits pages without local bindings", () => {
		const doc = keyboardDocOf({ keys: [STEP], browser: [] }, REGISTRY);
		assert.doesNotMatch(doc, /## Area A|## Card B/);
		assert.match(
			doc,
			/## Every Page\n\nMapped actions on every page[\s\S]*Previous or Next \| Product \|/,
		);
		assert.match(doc, /Native controls work on every page/);
	});

	it("introduces page-specific actions before the address", () => {
		const doc = keyboardDocOf(
			{
				keys: [
					STEP,
					{ ...STEP, keys: ["Escape"], page: "soup/a/b/index.html" },
				],
				browser: [],
			},
			REGISTRY,
		);
		assert.match(
			doc,
			/## Card B\n\nThis page adds mapped actions\.\n\n`soup\/a\/b\/index.html`/,
		);
		assert.doesNotMatch(doc, /## Area A/);
	});

	it("explains native controls when a page has no local or global bindings", () => {
		const browser = [{ ...STEP, page: "soup/a/index.html" }];
		const doc = keyboardDocOf({ keys: [], browser }, REGISTRY);
		assert.match(
			doc,
			/## Area A\n\nThis page adds browser controls\.\n\n`soup\/a\/index.html`/,
		);
		assert.match(
			doc,
			/## Card B\n\nThe browser’s common keys apply here\.\n\n`soup\/a\/b\/index.html`/,
		);
		assert.match(doc, /Previous or Next \| Browser \|/);
	});
});

it("FR.28 documents the family and product keys with their scope and action", () => {
	const family = {
		keys: [
			{
				keys: ["Escape"],
				action: "closeTopLayer",
				where: "an open layer",
				does: "closes the top layer",
			},
		],
	};
	const guide = keyboardDocOf({ keys: [STEP], browser: [] }, REGISTRY, family);
	assert.match(guide, /Escape.*an open layer.*closes the top layer.*Family/);
	assert.match(
		guide,
		/Left Arrow.*a view holds the focus.*Previous or Next.*Product/,
	);
});

it("FM.03 explains Escape on the Forest table in the generated key guide: it pauses and plays on", () => {
	const guide = keyboardDoc("cloudforest");
	assert.match(
		guide,
		/with none open it pauses the game, and in the pause it plays on/,
	);
	assert.match(guide, /Escape leaves the suit choice in place/);
});
