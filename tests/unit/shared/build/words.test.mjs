import assert from "node:assert/strict";
import { dirname } from "node:path";
import { it } from "node:test";
import {
	buildWordReader,
	readFamilyWord,
	resolveLocaleNamespace,
	resolveWordForm,
} from "../../../../src/shared/build/words.mjs";
import { LOCALE_NAMESPACE_ALIASES } from "../../../../src/sites.mjs";

const BROKEN_PATTERN = /broken/;

const root = "/word-values";
const localeInputs = (files) => ({
	aliases: LOCALE_NAMESPACE_ALIASES,
	readRegistry: () => ({ FAMILY_FOLDER: "src/shared" }),
	readSources: () => ({
		list: (folder) =>
			Object.keys(files).filter((file) => dirname(file) === folder),
		read: (file) => files[file],
	}),
});

it("words resolve indexed entries and plural forms without publishing locale notes", () => {
	const folder = "locales";
	const inputs = localeInputs({
		"src/shared/locales/common.json": JSON.stringify({
			close: "Close this copy",
		}),
		"locales/panel.json": JSON.stringify({
			header: "One panel",
			count: { one: "one card", many: "several cards" },
			lone: { one: "message" },
			outcomes: ["First", "Second"],
			_note: "For the editor",
		}),
	});
	const words = buildWordReader(folder, root, inputs);
	assert.equal(words.findWord("panel.outcomes.1"), "Second");
	assert.equal(words.findWord("panel.outcomes.2"), undefined);
	assert.equal(words.findWord("panel.outcomes."), undefined);
	assert.equal(words.findWord("panel.outcomes. 0"), undefined);
	assert.equal(words.findWord("common.close"), "Close this copy");
	assert.deepEqual(
		words.ownWords().map(([key]) => key),
		["panel.header", "panel.count", "panel.lone"],
	);
	const count = words.findWord("panel.count");
	assert.deepEqual(
		[
			resolveWordForm(count, 1),
			resolveWordForm(count, 2),
			resolveWordForm(count, 1, "many"),
		],
		["one card", "several cards", "several cards"],
	);
	assert.equal(resolveWordForm(words.findWord("panel.lone"), 2), "message");
	assert.equal(words.renderSlotSourceAttribute({}), "");
	assert.equal(
		words.renderSlotSourceAttribute({ name: { label: "panel.header" } }),
		' data-label-fill="{&quot;name&quot;:{&quot;label&quot;:&quot;panel.header&quot;}}"',
	);
	assert.equal(readFamilyWord("common.close"), "Close");
	assert.equal(readFamilyWord("common.close", root, inputs), "Close this copy");
	assert.equal(readFamilyWord("common.unknown", root, inputs), undefined);
});

it("maps a named locale file to its established word namespace", () => {
	assert.equal(
		resolveLocaleNamespace(
			"shared/locales/control.mjs",
			LOCALE_NAMESPACE_ALIASES,
		),
		"common",
	);
	assert.equal(
		resolveLocaleNamespace(
			"shared/locales/month.mjs",
			LOCALE_NAMESPACE_ALIASES,
		),
		"month",
	);
});

it("the build word reader rejects a malformed locale in the physical locale folder", () => {
	const folder = "src/cloudsunset/locales";
	const inputs = localeInputs({
		[`${folder}/register.json`]: '{"title":"Register"}',
		[`${folder}/discovery.json`]: '{ "discovery": broken }',
	});

	assert.throws(() => buildWordReader(folder, root, inputs), {
		name: "SyntaxError",
		message: new RegExp(BROKEN_PATTERN),
	});
});
