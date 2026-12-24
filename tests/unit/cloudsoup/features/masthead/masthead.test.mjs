import assert from "node:assert/strict";
import { it } from "node:test";
import { bindMasthead } from "../../../../../src/cloudsoup/features/masthead/masthead.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("binds the home logo through the feature entry", (context) => {
	const { document, window, page } = mountReference(context);
	const logo = document.querySelector(".masthead-logo");
	Object.assign(logo, {
		offsetWidth: 72,
		offsetHeight: 72,
		offsetLeft: 7,
		offsetTop: 2,
	});
	const scheduled = [];
	window.setTimeout = (callback) => scheduled.push(callback);
	bindMasthead(page);
	assert.equal(scheduled.length, 1);
	logo.emit("click");
	assert.equal(document.querySelector(".soup-bits").textContent, "S3EBS");
});
