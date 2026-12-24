// Force each source control's hover and focus in the same order as the geometry runner.
import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { checkVerdictSources } from "./source-control-measure.mjs";
import { builtDocument } from "../../../fixtures/shared/built-document.mjs";

const VISIBLE_ZERO_PATTERN = /visible|zero/i;

const HOVER_OVERLAPS_PATTERN = /hover: .*overlaps/;

const FOCUS_OVERLAPS_PATTERN = /focus: .*overlaps/;

const STATIC_VERDICTS_FEWER_PATTERN = /1 static verdicts have fewer/;

const sources =
	'<div class="source-links"><a class="source-link"><span>Cloud Soup</span></a>' +
	'<a class="source-link"><span>AWS page</span></a></div>';

const question = (className, open = true) =>
	`<article class="${className}"><details class="answer" ${open ? "open" : ""}>` +
	sources +
	"</details></article>";

const measure = (
	html,
	{ staticSources = false, zero = false, overlap = false } = {},
) => {
	const document = builtDocument(html);
	const forced = new Map();
	const controls = document.querySelectorAll(".source-link");
	controls.forEach((control, index) => {
		const getRect = () => {
			const size = zero ? 0 : 10;
			const left = overlap && forced.has(index) ? 0 : (index % 2) * 20;
			return {
				left,
				right: left + size,
				top: 0,
				bottom: size,
				width: size,
				height: size,
			};
		};
		for (const element of [control, control.firstElementChild]) {
			element.getClientRects = () => [getRect()];
			element.getBoundingClientRect = getRect;
			element.getAnimations = () => [];
		}
	});
	return checkVerdictSources(
		{
			async send(method, options) {
				if (method === "DOM.getDocument") return { root: { nodeId: 1 } };
				if (method === "DOM.querySelectorAll")
					return {
						nodeIds: document
							.querySelectorAll(options.selector)
							.map((element) => controls.indexOf(element) + 1),
					};
				if (options.forcedPseudoClasses.length)
					forced.set(options.nodeId - 1, options.forcedPseudoClasses);
				else forced.delete(options.nodeId - 1);
			},
			js: (expression) =>
				runInNewContext(expression, {
					document,
					getComputedStyle: () => ({
						outlineStyle: "none",
						visibility: "visible",
					}),
					requestAnimationFrame: (resolve) => resolve(),
				}),
		},
		{ required: true, staticSources },
	);
};

it("checks both named source chips at hover and focus and catches hidden or overlapping boxes", async () => {
	const html = question("question is-current has-verdict");
	const spaced = await measure(html);
	assert.equal(spaced.read, 2);
	assert.equal(spaced.findings.length, 0);
	const absent = await measure(html, { zero: true });
	assert.match(absent.findings.join(), VISIBLE_ZERO_PATTERN);
	const overlapping = await measure(html, { overlap: true });
	assert.match(overlapping.findings.join(), HOVER_OVERLAPS_PATTERN);
	assert.match(overlapping.findings.join(), FOCUS_OVERLAPS_PATTERN);
});

it("checks the opened static verdict sources separately within each question", async () => {
	const samples = question("question").repeat(8);
	const result = await measure(samples, { staticSources: true });
	assert.equal(result.read, 16);
	assert.equal(result.findings.length, 0);
	const closed = await measure(
		question("question", false) + samples.slice(question("question").length),
		{ staticSources: true },
	);
	assert.match(closed.findings.join(), STATIC_VERDICTS_FEWER_PATTERN);
});
