// Check the numbered evidence list and the link from Cost when it only has pricing.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	areaById,
	cardById as byId,
} from "../../../src/cloudsoup/pages/read-reference.mjs";
import { renderServiceCard as service } from "../../../src/cloudsoup/features/reference/views/service-card.mjs";
import { parse, listMarkupNodes } from "../../../src/shared/build/html.mjs";

const EBS = byId.get("amazon-ebs");
const STORAGE = areaById.get("storage");
const AT = "cloudsoup/storage/amazon-ebs/index.html";

const hasClass = (node, name) =>
	node.attributes?.class?.split(" ").includes(name);
const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) => hasClass(node, name));
const render = (card = EBS) => parse(service(card, STORAGE, AT));
const links = (root) =>
	[...listMarkupNodes(root)].filter((node) => node.name === "a");

describe("card sources", () => {
	it("R11 keeps source marks out of the service title and Cost", () => {
		assert.deepEqual(byClass(render(), "section-source"), []);
	});

	it("L1 sends Cost to the numbered pricing row when it has no claims", () => {
		const root = render({ ...EBS, panels: { ...EBS.panels, cost: [] } });
		const [menu] = byClass(root, "marks");
		const cost = links(menu).find(
			(link) => link.attributes["data-kind"] === "cost",
		);
		assert.equal(cost.attributes.href, "#amazon-ebs--cost");
		const [list] = byClass(root, "source-list");
		const target = [...listMarkupNodes(list)].find(
			(node) => node.attributes?.id === cost.attributes.href.slice(1),
		);
		assert.equal(target.name, "li");
		assert.equal(links(target)[0].attributes.href, EBS.pricingPage.text);
		assert.deepEqual(
			byClass(root, "panel").filter(
				(panel) => panel.attributes["data-kind"] === "cost",
			),
			[],
		);
	});

	it("L4 lists pricing with its evidence addresses", () => {
		const [list] = byClass(render(), "source-list");
		assert.equal(
			links(list).filter(
				(link) => link.attributes.href === EBS.pricingPage.text,
			).length,
			1,
		);
	});

	it("SP.18 keeps When to use and drops the alternatives section", () => {
		const root = render();
		const [use] = byClass(root, "use-section");
		assert.ok(use);
		assert.deepEqual(
			links(use).filter((link) =>
				link.attributes.href.startsWith("#amazon-ebs--else"),
			),
			[],
		);
		assert.ok(EBS.panels.choose.some((section) => section.form === "else"));
		assert.ok(
			![...listMarkupNodes(root)].some(
				(node) => node.attributes?.["data-form"] === "else",
			),
		);
	});
});
