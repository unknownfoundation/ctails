import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import {
	readPageSettings,
	screenClasses,
	screenConditions,
} from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	readViewportClass,
	renderScreenClassScript,
} from "../../../../../src/cloudforest/features/layout/layout.mjs";

const REM_PATTERN = /([\d.]+)rem/;

it("gives the current viewport class to the page composition", () => {
	const root = { dataset: { screenClass: "phone" } };
	assert.equal(readViewportClass(root), "phone");
	root.dataset.screenClass = "tablet";
	assert.equal(readViewportClass(root), "tablet");
});

it("marks the narrow dialog below 360 pixels and clears it at 360", () => {
	readPageSettings();
	const classes = screenClasses;
	const dataset = {};
	const listeners = new Map();
	const view = {
		innerWidth: 359,
		matchMedia: (query) => ({
			matches: view.innerWidth >= Number(query.match(REM_PATTERN)[1]) * 16,
		}),
		document: { documentElement: { dataset } },
		addEventListener: (name, listener) => listeners.set(name, listener),
	};
	runInNewContext(renderScreenClassScript(classes, screenConditions), view);
	assert.equal(dataset.phoneDialog, "narrow");
	view.innerWidth = 360;
	listeners.get("resize")();
	assert.equal(Object.hasOwn(dataset, "phoneDialog"), false);
	view.innerWidth = 361;
	listeners.get("resize")();
	assert.equal(Object.hasOwn(dataset, "phoneDialog"), false);
	assert.equal(dataset.screenClass, "phone");
});
