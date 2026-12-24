import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import {
	readViewportClass,
	renderScreenClassScript,
} from "../../../../../src/cloudforest/features/layout/layout.mjs";
import screenClasses from "../../../../../src/cloudforest/config/screen-classes.mjs";

it("gives the current viewport class to the page composition", () => {
	const root = { dataset: { screenClass: "phone" } };
	assert.equal(readViewportClass(root), "phone");
	root.dataset.screenClass = "tablet";
	assert.equal(readViewportClass(root), "tablet");
});

it("marks the narrow dialog below 360 pixels and clears it at 360", () => {
	const classes = Object.fromEntries(
		screenClasses.map((screen) => [screen.name, screen]),
	);
	const dataset = {};
	const listeners = new Map();
	const view = {
		innerWidth: 359,
		document: { documentElement: { dataset } },
		addEventListener: (name, listener) => listeners.set(name, listener),
	};
	runInNewContext(renderScreenClassScript(classes), view);
	assert.equal(dataset.phoneDialog, "narrow");
	view.innerWidth = 360;
	listeners.get("resize")();
	assert.equal(Object.hasOwn(dataset, "phoneDialog"), false);
	assert.equal(dataset.screenClass, "phone");
});
