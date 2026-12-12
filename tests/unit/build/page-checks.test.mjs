// The undrawn contents marker exempts a link regardless of its attribute order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { checkPage } from "../../../scripts/build/page-checks.mjs";

it("exempts a missing target when the undrawn marker precedes or follows the link", () => {
	const problems = [];
	const html =
		'<a data-not-drawn href="#first">First</a><a href="#second" class="row" data-not-drawn>Second</a>' +
		'<a data-not-drawn-extra href="#third">Third</a><a href="#fourth">Fourth</a>';
	checkPage(html, {
		used: new Set(),
		warn: (problem) => problems.push(problem),
	});
	assert.deepEqual(problems, [
		"a link to no id third",
		"a link to no id fourth",
	]);
});

it("compares decoded links and IDs, still warning for missing targets", () => {
	const problems = [];
	const html =
		'<a href="#a&amp;b">Link</a><div id="a&amp;b">Target</div>' +
		'<a href="#c&amp;d">Missing</a><div aria-labelledby="a&amp;b"></div>';
	checkPage(html, {
		used: new Set(),
		warn: (problem) => problems.push(problem),
	});
	assert.deepEqual(problems, ["a link to no id c&d"]);
});
