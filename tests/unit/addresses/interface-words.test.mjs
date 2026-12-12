// Prove the browser word judge independently of the debugging socket.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	findStateWords,
	indexFacts,
} from "../../addresses/interface-words/words.mjs";

const view = { page: "sample/index.html", state: "?review=open", width: 360 };
const observed = (target, value, selector = "#plant") => ({
	target,
	value,
	selector,
});

test("WC.03 a runtime text, attribute and pseudo-element name their address, state, width and selector", () => {
	const facts = indexFacts(["Service selection"]);
	assert.deepEqual(
		findStateWords(
			[
				observed("text", "Script text"),
				observed("title", "Script title"),
				observed("::before content", '"Generated word"'),
				observed("text", "⟦R⟧ Service selection 3"),
				observed("::after content", '"⟦L⟧" / "⟦A⟧"'),
				observed("::marker content", 'counter(source) ")"'),
			],
			view,
			facts,
		),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Script text"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant title "Script title"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant ::before content "Generated word"',
		],
	);
});

test("WC.03 a fact covers only its full occurrence, and cannot cover generated CSS text", () => {
	const facts = indexFacts(["Service selection"]);
	assert.deepEqual(
		findStateWords(
			[
				observed("text", "Service selection Extra"),
				observed("aria-label", "Selection"),
				observed("::after content", '"Service selection"'),
			],
			view,
			facts,
		),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Extra"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant aria-label "Selection"',
			'sample/index.html?review=open [state "?review=open", width 360] #plant ::after content "Service selection"',
		],
	);
});

test("SP.05 only the exact full source address covers its visible and accessible words", () => {
	const href = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
	const address = { href, peers: [href], whole: href, full: true };
	assert.deepEqual(
		findStateWords(
			[
				{ ...observed("text", "features.html"), source: { address } },
				{ ...observed("aria-label", href + " ⟦Opens⟧"), source: { address } },
				{
					...observed("text", "Invented"),
					source: { address: { ...address, whole: href + " Invented" } },
				},
			],
			view,
			indexFacts([]),
		),
		[
			'sample/index.html?review=open [state "?review=open", width 360] #plant text "Invented"',
		],
	);
});
