import assert from "node:assert/strict";
import { it } from "node:test";
import { inspectMotion, readMotionSourceFiles } from "./motion-coverage.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

const FIREFLY_MOTION_VAR_LOOP_PATTERN =
	/--firefly-motion: var\(--motion-loop-name, drift\)/;

const FIREFLY_MOTION_NONE_PATTERN = /--firefly-motion: none/;

const MOTION_SHARE_PATTERN = /--motion-share: 1/;

const FADE_SHARE_PATTERN = /--fade-share: 1/;

const MEDIA_CONDITION_REDUCED_MOTION_PATTERN =
	/@media \(--condition-reduced-motion\)/;

const MOTION_SHARE_EXPRESSION = /--motion-share: 0/;

const MOTION_LOOP_NAME_INITIAL_PATTERN = /--motion-loop-name: initial/;

const MEDIA_CONDITION_REDUCED_MOTION_EXPRESSION =
	/@media \(--condition-reduced-motion\)[\s\S]*--motion-loop-name: none/;

it("the shared loop name switches previously suppressed fireflies off under reduced motion", () => {
	const files = readMotionSourceFiles();
	const policy = files.find(
		({ path }) => path === "shared/styles/motion.css",
	).text;
	const lantern = files.find(
		({ path }) => path === "cloudforest/features/table/views/pile.css",
	).text;
	assert.match(policy, MOTION_LOOP_NAME_INITIAL_PATTERN);
	assert.match(policy, MEDIA_CONDITION_REDUCED_MOTION_EXPRESSION);
	assert.match(lantern, FIREFLY_MOTION_VAR_LOOP_PATTERN);
	assert.match(lantern, FIREFLY_MOTION_NONE_PATTERN);
});

it("every site's moving effect and fade reads the common motion policy", (t) => {
	const files = readMotionSourceFiles();
	const { findings, counts } = inspectMotion(files);
	assert.deepEqual(findings, []);
	const policy = files.find(
		({ path }) => path === "shared/styles/motion.css",
	)?.text;
	assert.ok(policy, "shared motion policy exists");
	assert.match(policy, MOTION_SHARE_PATTERN);
	assert.match(policy, FADE_SHARE_PATTERN);
	assert.match(policy, MEDIA_CONDITION_REDUCED_MOTION_PATTERN);
	assert.match(policy, MOTION_SHARE_EXPRESSION);
	for (const [kind, count] of [...counts].sort(calculateTextOrder))
		t.diagnostic(`${kind} ${count}`);

	for (const plant of [
		{
			path: "cloudsoup/plant.css",
			text: ".row { animation: rise-in var(--duration-3) var(--easing-out); }",
		},
		{
			path: "cloudballoon/plant.css",
			text: ".row { animation: fade-in var(--duration-3) var(--easing-out); }",
		},
		{
			path: "cloudforest/plant.css",
			text: ".row { transition: transform var(--duration-3) var(--easing-out); }",
		},
		{
			path: "cloudsunset/plant.css",
			text: ".row { transition: opacity var(--duration-3) var(--easing-out); }",
		},
		{
			path: "cloudsoup/plant.css",
			text: ".row { animation-duration: var(--duration-3); }",
		},
		{
			path: "cloudballoon/plant.mjs",
			text: "export const play = (element) => element.animate([]);",
		},
		{
			path: "cloudforest/plant.mjs",
			text: "export const move = (element) => element.style.transitionDuration = '2s';",
		},
		{
			path: "cloudsunset/plant.mjs",
			text: "export const move = () => requestAnimationFrame(move);",
		},
		{
			path: "cloudforest/plant.mjs",
			text: 'export const move = (element) => element.scrollIntoView({behavior: "smooth"});',
		},
		{ path: "cloudsoup/plant.css", text: ".row { scroll-behavior: smooth; }" },
		{ path: "cloudballoon/plant.css", text: ".row { --motion-share: 1; }" },
		{
			path: "cloudsunset/plant.mjs",
			text: 'export const move = (element) => element.style.setProperty("--motion-share", 1);',
		},
		{
			path: "cloudforest/plant.css",
			text: ".one { animation-duration: calc(1s * var(--motion-share)); } .two { animation-name: rise-in; }",
		},
	]) {
		assert.ok(
			inspectMotion([...files, plant]).findings.some((finding) =>
				finding.startsWith(plant.path),
			),
			plant.path,
		);
	}
});
