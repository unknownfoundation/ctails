import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import {
	forestNoticeFrameAddress,
	isForestReplacementFrameReady,
} from "./forest-notice-settle.mjs";

it("pins the replacement review seed on both roots, preserving the notice and other parameters", () => {
	for (const root of ["/reference", "/candidate"]) {
		const url = new URL(
			`file://${root}/cloudforest/index.html?screen=table&game=last-card&state=your-turn&notice=progress-lost&sound=off`,
		);
		assert.equal(forestNoticeFrameAddress(url), true);
		assert.equal(url.searchParams.get("seed"), "42");
		assert.equal(url.searchParams.get("notice"), "progress-lost");
		assert.equal(url.searchParams.get("sound"), "off");
	}
	const normal = new URL(
		"file:///candidate/cloudforest/index.html?screen=table&game=last-card&state=your-turn",
	);
	assert.equal(forestNoticeFrameAddress(normal), false);
	assert.equal(normal.searchParams.has("seed"), false);
});

it("requires a real visible replacement table without opening or dealing motion", () => {
	const read = ({
		moving = false,
		opening = false,
		dealing = false,
		notice = true,
		fanMoving = false,
	}) =>
		runInNewContext(`(${isForestReplacementFrameReady})()`, {
			document: {
				getAnimations: () => [
					{
						transitionProperty: "translate",
						playState: fanMoving ? "running" : "finished",
						effect: {
							target: {
								matches: (selector) => selector === ".seat .hand > li",
							},
						},
					},
					{ playState: "running" },
				],
				documentElement: { hasAttribute: () => opening },
				querySelector: (selector) =>
					({
						"main[data-screen=play] #table:not([data-moving])": moving
							? null
							: {},
						".dealing-card": dealing ? {} : null,
						".page-notice:popover-open": notice ? {} : null,
					})[selector],
			},
		});
	assert.equal(read({}), true);
	for (const unsettled of [
		{ moving: true },
		{ opening: true },
		{ dealing: true },
		{ notice: false },
		{ fanMoving: true },
	])
		assert.equal(read(unsettled), false);
});
