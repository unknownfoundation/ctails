// The built Soup pages against their adapter, and the search offered from every page.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PART_DELIVERY } from "../../../scripts/shared/config/part-delivery.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readPart } from "../../../scripts/shared/delivery/write-parts.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import {
	areas as AREAS,
	siteIdentity as SITE,
} from "../../../src/cloudsoup/build/content/read-reference.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import {
	built,
	cardFields,
	DIST,
	excuse,
	texts,
} from "../../support/cloudsoup/page-records.mjs";
import { NOT_SHOWN } from "../../support/cloudsoup/unshown.mjs";

import {
	FIELD,
	registry,
	areaPath,
	cardPath,
	HOME,
} from "../../fixtures/cloudsoup/built-pages-fixture.mjs";
import { calculateTextOrder } from "../../../scripts/shared/repository/calculate-text-order.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

const checkCardAreaServicesNodesListMarkupNodes = ({
	area,
	links,
	stepState,
}) => {
	for (const card of area.services) {
		const nodes = listMarkupNodes(parseHtml(built(cardPath(area.id, card.id))));
		for (const table of nodes) {
			if (
				table.name !== "table" ||
				!table.attributes.class?.split(" ").includes("comparison")
			)
				continue;
			stepState.tableCount++;
			for (const link of listMarkupNodes(table)) {
				if (link.name === "a" && link.attributes.href)
					links.push([card.id, readTextContent(link)]);
			}
		}
	}
};

const missingOf = (area, readPage = built) => {
	const missing = [];
	const overview = readPage(areaPath(area.id));
	const areaTexts = texts(
		{
			area: { form: area.form, name: area.name },
			groups:
				area.form === "brief"
					? []
					: area.groups.map(({ name, question }) => ({ name, question })),
		},
		"$",
	);
	for (const value of areaTexts)
		if (!overview.includes(FIELD(value.ref))) missing.push(value);
	for (const card of area.services) {
		const fields = cardFields(readPage(cardPath(area.id, card.id)), card);
		if (area.form === "brief") {
			const group = area.groups.find(
				(matchedGroup) => matchedGroup.id === card.group,
			);
			for (const value of texts([group.name], "$.group"))
				if (!fields.has(value.ref)) missing.push(value);
		}
		for (const value of texts(card, "$.card"))
			if (!fields.has(value.ref))
				missing.push({ ...value, form: area.form, card });
	}
	return missing;
};

describe("the built pages against their adapter", () => {
	it("ships no Terms page or local link to that address", () => {
		const terms = "cloudsoup/terms/index.html";
		assert.equal(
			existsSync(new URL(terms, new URL("../../../dist/", import.meta.url))),
			false,
		);
		assert.equal(Object.hasOwn(registry.pages, terms), false);
		for (const path of Object.keys(registry.pages)) {
			for (const node of listMarkupNodes(parseHtml(built(path)))) {
				if (node.name !== "a") continue;
				const link = new URL(node.attributes.href, `https://site.test/${path}`);
				assert.notEqual(link.pathname, `/${terms}`, path);
			}
		}
	});

	it("keeps every comparison value and row description free of links", () => {
		let tableCount = 0;
		const links = [];
		for (const area of AREAS) {
			checkCardAreaServicesNodesListMarkupNodes({
				area,
				links,
				stepState: {
					get tableCount() {
						return tableCount;
					},
					set tableCount(value) {
						tableCount = value;
					},
				},
			});
		}
		assert.ok(tableCount > 0, "comparison tables were built");
		assert.deepEqual(links, []);
	});

	it("builds a page for the site's address, each area, each service card", () => {
		const paths = [
			HOME,
			...AREAS.flatMap((area) => [
				areaPath(area.id),
				...area.services.map((card) => cardPath(area.id, card.id)),
			]),
		];
		assert.deepEqual(
			[...paths].sort(calculateTextOrder),
			Object.keys(registry.pages).sort(calculateTextOrder),
		);
		assert.deepEqual(
			paths.filter((path) => !existsSync(`${DIST}${path}`)),
			[],
		);
	});

	it("shows on an area's pages every text the adapter hands them, or names it in NOT_SHOWN with its reason", () => {
		for (const area of AREAS) {
			const missing = missingOf(area).filter((value) => !excuse(value));
			assert.deepEqual(
				missing.map((value) => `${value.path} ${value.ref}`),
				[],
				area.id,
			);
		}
	});

	it("finds a definition removed from its own page when another page still has it", () => {
		const area = AREAS.find((selectedArea) => selectedArea.id === "storage");
		const card = area.services[0],
			other = area.services[1];
		const ref = card.definitions[0].claim.ref;
		const planted = (path) => {
			const html = built(path);
			if (path === cardPath(area.id, card.id))
				return html.replaceAll(FIELD(ref), "");
			return path === cardPath(area.id, other.id) ? html + FIELD(ref) : html;
		};
		assert.ok(
			missingOf(area, planted).some(
				(value) => value.ref === ref && !excuse(value),
			),
		);
	});

	it("reports the card’s missing short name when only the side column carries it", () => {
		const area = AREAS.find((selectedArea) => selectedArea.id === "storage");
		const card = AREAS.flatMap((candidateArea) => candidateArea.services).find(
			(candidateCard) => candidateCard.id === "amazon-ebs",
		);
		const ref = card.shortName.ref;
		const planted = (path) => {
			const html = built(path);
			if (path !== cardPath(area.id, card.id)) return html;
			const side = '<div class="side" id="side">';
			assert.ok(html.includes(side));
			return html
				.replaceAll(FIELD(ref), "")
				.replace(side, `${side}<span ${FIELD(ref)}>Amazon EBS</span>`);
		};
		assert.ok(
			missingOf(area, planted).some(
				(value) => value.ref === ref && !excuse(value),
			),
		);
	});

	it("excuses a short name only on the brief form and only when the plate spells it in full", () => {
		const name = { text: "Same name" };
		const check = (form, shortName) =>
			excuse({ path: "$.card.shortName", form, owner: { name, shortName } });
		assert.ok(check("brief", name));
		assert.equal(check("full", name), undefined);
		assert.equal(check("brief", { text: "Short" }), undefined);
	});

	it("shows the site's name and line on every kind of page", () => {
		for (const path of [
			HOME,
			areaPath("developer-tools"),
			cardPath("storage", "amazon-s3"),
		]) {
			const html = built(path);
			assert.ok(
				html.includes(FIELD(SITE.name.ref)) &&
					html.includes(FIELD(SITE.tagline.ref)),
				path,
			);
		}
	});

	it("gives every entry of NOT_SHOWN a reason, and uses each", () => {
		const unshown = AREAS.flatMap((area) => missingOf(area));
		const shortName = { text: "Same name" };
		const briefShortName = {
			path: "$.card.shortName",
			owner: { name: shortName, shortName },
			form: "brief",
		};
		const briefOnly = excuse(briefShortName);
		for (const entry of NOT_SHOWN) {
			assert.ok(entry.reason.length > 0, String(entry.path));
			assert.ok(
				entry === briefOnly || unshown.some((t) => excuse(t) === entry),
				`${entry.path} excuses no text`,
			);
		}
	});
});

it("ships the search as a registered part and offers it from every page", () => {
	const { content } = readPart(
		{
			name: "search-index",
			text: readFileSync(
				findScriptAddress(`${DIST}cloudsoup/parts/search-index.js`),
				"utf8",
			),
		},
		PART_DELIVERY,
	);
	assert.deepEqual(
		content.areas.map((area) => area.id),
		AREAS.map((area) => area.id),
	);
	for (const [i, area] of AREAS.entries()) {
		const cards = area.services;
		assert.equal(content.areas[i].cards.length, cards.length);
		for (const [j, card] of cards.entries()) {
			const hit = content.areas[i].cards[j];
			assert.ok(hit.names.includes(card.shortName.text.toLowerCase()));
			assert.equal(
				hit.definition,
				(card.definitions[0]?.claim.text ?? "").toLowerCase(),
			);
			assert.equal(Object.hasOwn(hit, "status"), false);
			assert.ok(hit.html.includes(`${area.id}/${card.id}/index.html`));
		}
	}
	const hitsFor = (query) =>
		content.areas.map((area) => ({
			area,
			hits: area.cards.filter(
				(card) => card.names.includes(query) || card.definition.includes(query),
			),
		}));
	const data = {
		groups: hitsFor("data").filter((group) => group.hits.length),
	};
	data.total = data.groups.reduce((sum, group) => sum + group.hits.length, 0);
	const mentionsData = (card) =>
		[
			card.name.text,
			card.shortName.text,
			...card.formerNames.map((name) => name.text),
			card.definitions[0]?.claim.text ?? "",
		].some((text) => text.toLowerCase().includes("data"));
	assert.equal(
		data.total,
		AREAS.flatMap((area) => area.services).filter(mentionsData).length,
	);
	assert.equal(
		data.groups.length,
		AREAS.filter((area) => area.services.some(mentionsData)).length,
	);
	assert.ok(data.total > 1 && data.groups.length > 1);
	assert.deepEqual(
		data.groups.map((group) => group.area.id),
		AREAS.filter((area) => area.services.some(mentionsData)).map(
			(area) => area.id,
		),
	);
	assert.equal(
		hitsFor("flink").reduce((sum, group) => sum + group.hits.length, 0),
		1,
	);
	assert.deepEqual(
		content.uncovered
			.filter((entry) => entry.name.includes("cloud9"))
			.map((entry) => entry.name),
		["aws cloud9"],
	);
	const sunset = resolveSourceUrl("data/cloudsunset/register/entries.json");
	const noCards = JSON.parse(readFileSync(sunset))
		.map((entry) => entry.record)
		.filter((record) => record.scope === "service" && record.card === null);
	assert.deepEqual(
		content.uncovered.map((entry) => entry.name).sort(),
		noCards.map((entry) => entry.name.toLowerCase()).sort(),
	);
	for (const entry of noCards) {
		const html = content.uncovered.find(
			(row) => row.name === entry.name.toLowerCase(),
		).html;
		for (const value of [entry.name, entry.summary, entry.replacement].filter(
			Boolean,
		))
			assert.ok(html.includes(formatHtmlText(value)), entry.id);
		const wordOfPage = {
			documentation: "source.awsPage",
			"lifecycle-list": "source.lifecycleList",
		}[entry.page_role];
		const [address, word] = (() => {
			if (entry.page) {
				return [entry.page, wordOfPage];
			}
			if (entry.listed_on) {
				return [entry.listed_on, "source.lifecycleList"];
			}
			return [entry.announcement, "source.awsAnnouncement"];
		})();
		const source = [...listMarkupNodes(parseHtml(html))].find(
			(node) =>
				node.name === "a" &&
				node.children.some(
					(child) => child.attributes?.["data-label"] === word,
				),
		);
		assert.equal(source?.attributes.href, address?.split("#", 1)[0], entry.id);
		assert.ok(html.includes(`index.html#${entry.id}`), entry.id);
	}
	for (const path of Object.keys(registry.pages))
		assert.ok(built(path).includes('data-part="search-index"'), path);
});
