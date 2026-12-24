// The composition exits quietly when a page has no table.

import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { startPage } from "../../../src/cloudforest/app.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
	readMemberName,
} from "../../../scripts/shared/syntax/read-program.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { runInNewContext } from "node:vm";
import { reachedState } from "../../browser/shared/support/addresses/registered.mjs";
import { read } from "../../support/cloudforest/read-table-page-source.mjs";

it("checks for the table before reading or binding any game controls", () => {
	const lookedUp = [];
	const previous = globalThis.document;
	globalThis.document = {
		documentElement: {},
		getElementById(id) {
			lookedUp.push(id);
			return id === "main" ? {} : null;
		},
	};
	try {
		startPage({ params: {} });
		assert.deepEqual(lookedUp, ["main", "table"]);
	} finally {
		if (previous === undefined) Reflect.deleteProperty(globalThis, "document");
		else globalThis.document = previous;
	}
});

startPageInputs();

describe("The playing table at the page boundary", () => {
	it("all four games install one engine session and one set of lifecycle listeners", () => {
		const files = listBrowserModulePaths(
			ROOT,
			readSiteBuild(
				"cloudforest",
				undefined,
				REPOSITORY_LAYOUT.distributionFolder,
			).scripts.entry,
		).filter((p) => p.startsWith("src/cloudforest/"));
		const calls = files.flatMap((path) =>
			[
				...readScriptNodes(
					parseScript(read(path.replace("src/cloudforest/", "")), path),
				),
			]
				.map(({ node }) => node)
				.filter((node) => node.type === "CallExpression"),
		);
		assert.equal(
			calls.filter((node) => node.callee.name === "buildPlaySession").length,
			1,
		);
		assert.equal(
			calls.filter(
				(node) =>
					readMemberName(node.callee) === "request" &&
					node.callee.object.name === "wakeLock" &&
					readString(node.arguments[0]) === "screen",
			).length,
			1,
		);
		assert.equal(
			calls.filter(
				(node) =>
					readMemberName(node.callee) === "addEventListener" &&
					readString(node.arguments[0]) === "freeze",
			).length,
			1,
		);
	});

	it("a registered question needs a prompt and a registered end needs final score rows", () => {
		const visible = { checkVisibility: () => true, closest: () => null };
		const prompt = { ...visible, textContent: "Name the service." };
		const row = {
			dataset: { place: "1", score: "0", right: "0" },
			querySelector: (selector) => ({
				textContent: selector === ".end-seat-name" ? "Ibis" : "0",
			}),
		};
		const screen = { dataset: { screen: "play" } };
		const question = new Map([
			["main", screen],
			["#table", { dataset: { engine: "collect", gameState: "question" } }],
		]);
		const document = {
			documentElement: {
				classList: { contains: () => true },
				hasAttribute: () => false,
			},
			querySelector: (selector) => question.get(selector),
			querySelectorAll: () => [],
		};
		const reached = runInNewContext(`(${reachedState.toString()})`, {
			document,
			URL,
			CSS: { escape: (value) => value },
		});
		assert.equal(
			reached(
				"cloudforest",
				"cloudforest/index.html?game=collect&state=question",
			),
			false,
		);
		question.set("#question-window #question-heading", prompt);
		question.set(
			"#question-window :is(.question-actions button, .choices button, .letters li)",
			visible,
		);
		assert.equal(
			reached(
				"cloudforest",
				"cloudforest/index.html?game=collect&state=question",
			),
			true,
		);
		screen.dataset.screen = "end";
		question.set("#end", { dataset: { seats: "2" } });
		question.set("#end-again", visible);
		question.set("#end-other", visible);
		const address = "cloudforest/index.html?game=collect&screen=end&seats=2";
		assert.equal(reached("cloudforest", address), false);
		document.querySelectorAll = () => [
			row,
			{ ...row, dataset: { ...row.dataset, place: "2" } },
		];
		assert.equal(reached("cloudforest", address), true);
	});
});
