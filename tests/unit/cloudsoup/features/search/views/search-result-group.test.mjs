import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSearchGroup } from "../../../../../../src/cloudsoup/features/search/views/search-result-group.mjs";
import { mountReference } from "../../../../../fixtures/cloudsoup/mount-reference.mjs";

it("draws a group's public heading and its count with home-relative result links", (context) => {
	const { document } = mountReference(context);
	const drop = document.getElementById("drop");
	drop.dataset.home = "../../index.html";
	const group = renderSearchGroup({
		area: {
			headingId: "results-storage",
			name: { text: "Storage", ref: "storage.name" },
			cycle: 3,
		},
		hits: [{ html: '<li><a href="volume/index.html">Volume</a></li>' }],
		hitCount: 1,
		pageDocument: document,
		drop,
	});
	assert.equal(group.dataset.cycle, 3);
	assert.equal(group.classList.contains("result-area"), true);
	const heading = group.querySelector(".result-head");
	assert.ok(heading);
	assert.equal(
		heading.querySelector(".cycle-mark").getAttribute("aria-hidden"),
		"true",
	);
	assert.equal(
		heading.querySelector(".result-area-name").dataset.field,
		"storage.name",
	);
	assert.ok(group.querySelector("ul.results"));
	assert.equal(group.getAttribute("aria-labelledby"), "results-storage");
	assert.equal(group.querySelector("h2").textContent, "Storage");
	assert.equal(group.querySelector(".result-count").textContent, "1");
	assert.equal(
		group.querySelector("a").getAttribute("href"),
		"../../volume/index.html",
	);
});
