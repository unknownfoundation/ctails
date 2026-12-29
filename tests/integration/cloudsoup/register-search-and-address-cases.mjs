import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";

export const registerSearchAndAddressCases = ({
	startPage,
	areaPage: caseAreaPage,
	cardPage: caseCardPage,
	visibleSectionBounds: caseVisibleSectionBounds,
	belowViewSectionBounds: caseBelowViewSectionBounds,
}) => {
	it("renders the cross-product-built heading id in the search results", async () => {
		const id = "area/a:b";
		const headingId = buildDomId(`results-${id}`);
		const area = {
			id,
			headingId,
			name: { text: "Area", ref: "index#name" },
			cycle: 1,
			cards: [
				{
					names: "fixture",
					definition: "",
					html: '<li><a href="storage/index.html">Fixture</a></li>',
				},
			],
		};
		const { document } = startPage({
			page: caseAreaPage,
			state: "?search=fixture",
			isNarrow: false,
			navigationType: "navigate",
			searchIndex: {
				areas: [area],
				uncovered: [],
			},
		});
		await setImmediate();
		assert.equal(document.getElementById("drop").dataset.partState, "ready");
		const groups = document.getElementById("results").children;
		assert.equal(groups.length, 1);
		const [group] = groups;
		assert.equal(group.children[0].children[1].id, headingId);
		assert.equal(group.getAttribute("aria-labelledby"), headingId);
	});

	it("opens About after a malformed fragment and recovers when the hash changes to a valid tab", async () => {
		const { document, window, events, pending } = startPage({
			page: caseCardPage,
			state: "?dialog=about#%",
			isNarrow: true,
		});
		assert.ok(document.getElementById("about").open);
		const section = document.getElementById("amazon-s3--parts");
		let selected = 0;
		section.getBoundingClientRect = () =>
			selected ? caseVisibleSectionBounds : caseBelowViewSectionBounds;
		section.scrollIntoView = () => {
			selected++;
		};
		for (const hash of [
			"#%E2%82",
			"#%25",
			"#%2525",
			"#caf%C3%A9",
			"#a+b",
			"#",
			"#unknown",
			"#%61mazon-s3--parts",
		]) {
			window.location.hash = hash;
			for (const change of events.get("hashchange")) change();
			for (const resize of events.get("resize")) resize();
		}
		await Promise.all(pending);
		assert.equal(selected, 1);
		assert.equal(
			document
				.querySelector('.marks a[href="#amazon-s3--parts"]')
				.getAttribute("aria-current"),
			"location",
		);
	});
};
