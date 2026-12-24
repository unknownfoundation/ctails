import assert from "node:assert/strict";
import test from "node:test";
import { renderMasthead } from "../../../../../../src/cloudsunset/features/scene/views/masthead-view.mjs";

const MASTHEAD_SUN_PATTERN = /masthead-sun|masthead-sun/;
const H1_CLASS_MASTHEAD_CONTENT_PATTERN =
	/<h1 class="masthead-content"><rect x="34" y="16" width="22" height="28\.2"\/><g clip-path="url\(#masthead-sun\)"><circle class="masthead-sun" cx="23"\/><\/g><span class="masthead-name">/;

test("keeps the fixed clip window around the independently moving sun", () => {
	const markup = renderMasthead({
		readLogo: () =>
			'<rect x="34" y="30" width="22" height="14.2"/><circle cx="23" clip-path="url(#masthead-sun)"/>',
		drawing: (_name, { logo }) => logo,
		renderWord: (key) => (key === "masthead.cloud" ? "Cloud" : "Sunset"),
		writeBuildProblem: (message) => assert.fail(message),
	});
	assert.match(markup, H1_CLASS_MASTHEAD_CONTENT_PATTERN);
});

for (const [missing, source] of [
	["sun", ""],
	["matching cut", '<circle cx="23" clip-path="url(#masthead-sun)"/>'],
]) {
	test(`reports the missing ${missing} without inventing a logo`, () => {
		const problems = [];
		const markup = renderMasthead({
			readLogo: () => source,
			drawing: () => assert.fail("drew a replacement"),
			renderWord: (key) => key,
			writeBuildProblem: (problem) => problems.push(problem),
		});
		assert.equal(problems.length, 1);
		assert.doesNotMatch(markup, MASTHEAD_SUN_PATTERN);
	});
}
