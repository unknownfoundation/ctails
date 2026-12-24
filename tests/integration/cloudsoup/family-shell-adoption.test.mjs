// Match the family bar and About to the built reference and its asset records.
import referenceIndex from "../../../src/cloudsoup/config/records/index.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { buildCardPagePath as cardPage } from "../../../src/cloudsoup/build/paths.mjs";
import { listMarkupNodes as readNodes } from "../../../src/shared/build/html.mjs";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";
import {
	built,
	elements,
	hasClass,
	byId,
	links,
	isSafe,
	nameOf,
} from "../../support/cloudsoup/page-records.mjs";

readPageInputs();

const checkNodes = ({ path, bundledCopyrights }) => {
	const nodes = elements(built(path));
	const body = nodes.find((node) => node.name === "body");
	const barSiblings = [];
	const credits = [];
	for (const node of readNodes(body)) {
		if (
			node.type === "text" &&
			!["script", "style"].includes(node.parent.name)
		) {
			if (rawAddress.test(node.text)) {
				assert.ok(
					node.parent.attributes["data-field"]?.endsWith(".credit"),
					`${path}: ${node.text}`,
				);
				credits.push(node.text.trim());
			}
		}
		if (node.name !== "a") continue;
		const target = new URL(
			node.attributes.href,
			`https://test.invalid/${path}`,
		);
		if (
			target.origin === "https://test.invalid" &&
			CLOUDSOUP_PATTERN.test(target.pathname)
		)
			continue;
		if (!HTTPS_PATTERN.test(target.protocol)) continue;
		const product =
			target.origin === "https://test.invalid" &&
			INDEX_PATTERN.exec(target.pathname)?.[1];
		const productSibling =
			siblings.includes(product) &&
			hasClass(node, "fam-item") &&
			!target.search &&
			!target.hash;
		if (productSibling) barSiblings.push(product);
		else assert.ok(isSafe(node), `${path}: ${node.attributes.href}`);
	}
	assert.deepEqual(barSiblings.sort(calculateTextOrder), siblings, path);
	assert.deepEqual(credits.sort(calculateTextOrder), bundledCopyrights, path);
};

const HTTPS_DOCS_AWS_AMAZON_PATTERN =
	/^https:\/\/(?:docs\.)?aws\.amazon\.com\//;

const CLOUDSOUP_PATTERN = /^\/cloudsoup(?:\/|$)/;

const HTTPS_PATTERN = /^https?:$/;

const INDEX_PATTERN = /^\/([^/]+)\/index\.html$/;

const ASSETS = referenceIndex.assets;

const siblings = ["cloudballoon", "cloudforest", "cloudsunset"];

const rawAddress = /(?:https?:\/\/|\bgithub\.com\/)[^\s<]+/i;

it("limits raw addresses to the verbatim font credits and reconciles each actual bar exception", () => {
	const bundledCopyrights = ASSETS.filter((asset) =>
		rawAddress.test(asset.credit?.text ?? ""),
	)
		.map((asset) => asset.credit.text)
		.sort();
	const paths = [
		"cloudsoup/index.html",
		...AREAS.flatMap((area) => [
			`cloudsoup/${area.id}/index.html`,
			...area.services.map((card) => cardPage(area.id, card.id)),
		]),
	];
	for (const path of paths) {
		checkNodes({ path, bundledCopyrights });
	}
});

it("preserves About heading fragments and the copyright recorded for each asset", () => {
	const nodes = elements(built("cloudsoup/index.html"));
	const about = byId(nodes, "about");
	const headings = new Map([
		["about-h", "h2"],
		["ab-what", "h3"],
		["ab-facts", "h3"],
		["ab-privacy", "h3"],
		["ab-unofficial", "h3"],
		["ab-licences", "h3"],
		["ab-maker", "h3"],
	]);
	const inside = [...readNodes(about)];
	for (const [id, tag] of headings) {
		const target = byId(inside, id);
		assert.ok(target && [target.name, target.parent.name].includes(tag), id);
	}
	for (const asset of ASSETS) {
		const credit = asset.credit?.text;
		if (!credit) continue;
		assert.ok(
			inside.some(
				(node) =>
					node.attributes?.["data-field"] === asset.credit.ref &&
					nameOf(node) === credit,
			),
			asset.id,
		);
	}
});

it("ships one readable About with its six sections and named AWS credits", () => {
	const nodes = elements(built("cloudsoup/index.html"));
	const about = byId(nodes, "about");
	assert.equal(about.name, "dialog");
	assert.ok(Object.hasOwn(about.attributes, "open"));
	assert.ok(hasClass(about, "dialog-sheet-reading"));
	assert.deepEqual(
		[...readNodes(about)]
			.filter((node) => node.name === "section")
			.map((node) => node.attributes["data-part"]),
		["what", "facts", "privacy", "unofficial", "licences", "maker"],
	);
	const aws = links(about).filter((link) =>
		HTTPS_DOCS_AWS_AMAZON_PATTERN.test(link.attributes.href),
	);
	assert.ok(aws.length >= 6);
	assert.ok(aws.every((link) => hasClass(link, "source-link") && isSafe(link)));
});
