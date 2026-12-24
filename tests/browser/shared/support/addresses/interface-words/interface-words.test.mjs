// Prove the browser word judge independently of the debugging socket.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { CHECK_CONTEXT } from "../../../../../../scripts/shared/config/check-context.mjs";
import { buildCheckContext } from "../../../../../../scripts/shared/repository/build-check-context.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { generatedContentAttributes } from "./run.mjs";
import { findStateWords, indexFacts } from "./words.mjs";

const view = { page: "sample/index.html", state: "?review=open", width: 360 };

const observed = (target, value, selector = "#plant") => ({
	target,
	value,
	selector,
});

test("the word runner attributes headings from CSS in its ignored pseudo build", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		".gitignore": "generated/\nsrc/soup/ignored.css\n",
		"generated/pseudo/dist/soup/style.css":
			"td::before { content: attr(data-heading); }",
		"src/soup/style.css": "p::before { content: attr(data-source); }",
		"src/soup/ignored.css": "p::before { content: attr(data-ignored); }",
	});
	const {
		root: ROOT,
		resolveRelativePath,
		listCheckFiles,
	} = buildCheckContext([`--root=${root}`], CHECK_CONTEXT);
	assert.deepEqual(
		[
			generatedContentAttributes(join(ROOT, "generated/pseudo/dist")),
			listCheckFiles(join(ROOT, "src"), (name) => name.endsWith(".css")).map(
				resolveRelativePath,
			),
		],
		[
			["aria-label", "title", "alt", "placeholder", "data-heading"],
			["src/soup/style.css"],
		],
	);
});

test("a runtime text, attribute and pseudo-element name their address, state, width and selector", () => {
	const facts = indexFacts(["Service selection"]);
	assert.deepEqual(
		findStateWords({
			observations: [
				observed("text", "Script text"),
				observed("title", "Script title"),
				observed("::before content", '"Generated word"'),
				observed("text", "⟦R⟧ Service selection 3"),
				observed("::after content", '"⟦L⟧" / "⟦A⟧"'),
				observed("::marker content", 'counter(source) ")"'),
			],
			pageState: view,
			facts,
		}),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Script text"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant title "Script title"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant ::before content "Generated word"',
		],
	);
});

test("a fact covers only its full occurrence, and cannot cover generated CSS text", () => {
	const facts = indexFacts(["Service selection"]);
	assert.deepEqual(
		findStateWords({
			observations: [
				observed("text", "Service selection Extra"),
				observed("aria-label", "Selection"),
				observed("::after content", '"Service selection"'),
			],
			pageState: view,
			facts,
		}),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Extra"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant aria-label "Selection"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant ::after content "Service selection"',
		],
	);
});

test("only the exact full source address covers its visible and accessible words", () => {
	const href = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
	const address = { href, peers: [href], whole: href, full: true };
	assert.deepEqual(
		findStateWords({
			observations: [
				{ ...observed("text", "features.html"), source: { address } },
				{ ...observed("aria-label", `${href} ⟦Opens⟧`), source: { address } },
				{
					...observed("text", "Invented"),
					source: { address: { ...address, whole: `${href} Invented` } },
				},
			],
			pageState: view,
			facts: indexFacts([]),
		}),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Invented"',
		],
	);
});
