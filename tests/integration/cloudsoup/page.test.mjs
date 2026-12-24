// The built Soup page: script failure, search headings, font credit, titles, comparison cells and the ways between pages.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { probeBundleFallback } from "../../support/shared/probe-bundle-fallback.mjs";
import { PART_DELIVERY } from "../../../scripts/shared/config/part-delivery.mjs";
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { readPart } from "../../../scripts/shared/delivery/write-parts.mjs";
import { reference } from "../../../src/cloudsoup/build/templates/presentation.mjs";
import {
	areas as AREAS,
	bundledAssets as ASSETS,
	cardById as byId,
	siteIdentity as SITE,
} from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import {
	built,
	cardArticle,
	DIST,
} from "../../support/cloudsoup/page-records.mjs";

import {
	FIELD,
	registry,
	areaPath,
	cardPath,
	HOME,
} from "../../fixtures/cloudsoup/built-pages-fixture.mjs";

const checkTableTablesRowTableRows = ({ tables, rendered, stepState }) => {
	for (const table of tables)
		for (const row of table.rows)
			for (const cell of row.cells) {
				if (!cell || cell.flag === null) continue;
				stepState.flags++;
				assert.ok(
					rendered.some(
						(node) =>
							node.attributes["data-field"] === cell.text.ref &&
							readTextContent(node) === cell.text.text,
					),
					cell.text.ref,
				);
			}
};

const CLASS_SOUP_SERVICE_PATTERN = /class="soup-service"/;
const EFS_STANDARD_PATTERN = /EFS Standard/;
const HREF_AMAZON_EFS_STANDARD_PATTERN = /href="#amazon-efs_2f_efs-standard"/;
const ID_AMAZON_DYNAMODB_SETTINGS_PATTERN =
	/id="amazon-dynamodb--settings"[^>]*><div class="section-head"><h3[^>]*><span data-label="panel.settings">Settings<\/span>/;
const ID_AWS_BACKUP_OTHER_PATTERN =
	/id="aws-backup--other-settings"[^>]*><div class="section-head"><h3[^>]*><span data-label="panel.otherSettings">Other settings<\/span>/;
const LI_CLASS_SIDE_AREA_PATTERN =
	/<li class="side-area is-current" data-area="storage".*?<\/a>/s;

const BUSINESS = AREAS.find((area) => area.id === "business-applications");

it("hands the page back to the styles of a page without a script when its script fails to load", () => {
	const scripts = [...listMarkupNodes(parseHtml(built(HOME)))].filter(
		(node) => node.name === "script",
	);
	const early = scripts.find((node) => !node.attributes.src);
	const [pageScript] = scripts.filter((node) =>
		node.attributes.src?.startsWith("app."),
	);
	const classes = new Set();
	const classList = {
		add: (name) => classes.add(name),
		remove: (name) => classes.delete(name),
	};
	// The content policy refuses an inline handler, so the early script registers the fallback.
	assert.equal(pageScript.attributes.onerror, undefined);
	const probe = probeBundleFallback(early.children[0].text, { classList });
	assert.equal(classes.has("script-ready"), true);
	probe.failScript({});
	assert.equal(classes.has("script-ready"), true);
	probe.failScript(pageScript.attributes);
	assert.equal(classes.has("script-ready"), false);
});

it("ships the cross-product-built heading id for each search result group", () => {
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
	for (const area of content.areas)
		assert.equal(area.headingId, buildDomId(`results-${area.id}`));
});

it("credits the source of the fonts beside their licence", () => {
	const about = [...listMarkupNodes(parseHtml(built(HOME)))].find(
		(node) => node.attributes?.id === "about",
	);
	const elements = [...listMarkupNodes(about)];
	const links = elements.filter((node) => node.name === "a");
	for (const font of ASSETS.filter(
		(asset) => asset.id !== "architecture-icons",
	)) {
		assert.ok(
			links.some((link) => link.attributes.href === font.sourceAddress),
			font.id,
		);
		assert.ok(
			links.some((link) => link.attributes.href === font.licenceAddress),
			font.id,
		);
		if (font.credit) {
			assert.ok(
				elements.some(
					(node) =>
						node.attributes?.["data-field"] === font.credit.ref &&
						readTextContent(node) === font.credit.text,
				),
				font.id,
			);
		}
	}
});

it("builds Business applications with four groups and five full cards", () => {
	assert.equal(BUSINESS.form, "full");
	assert.equal(BUSINESS.services.length, 5);
	const html = built(areaPath(BUSINESS.id));
	assert.equal([...html.matchAll(/class="overview-group"/g)].length, 4);
	for (const card of BUSINESS.services)
		assert.match(
			built(cardPath(BUSINESS.id, card.id)),
			CLASS_SOUP_SERVICE_PATTERN,
		);
});

it("uses the site name from the index in the title on all pages", () => {
	for (const path of Object.keys(registry.pages))
		assert.ok(
			built(path).includes(` · ${formatHtmlText(SITE.name.text)}</title>`),
			path,
		);
});

it("marks each yes or no with the exact text field of its comparison cell", () => {
	let flags = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			const tables = card.panels.parts.flatMap((section) =>
				section.table ? [section.table] : [],
			);
			if (!tables.length) continue;
			const article = cardArticle(built(cardPath(area.id, card.id)), card);
			const rendered = [...listMarkupNodes(article)]
				.filter(
					(node) => node.name === "td" && node.attributes.class === "yes-no",
				)
				.flatMap((td) =>
					[...listMarkupNodes(td)].filter(
						(node) => node.attributes?.["data-field"],
					),
				);
			checkTableTablesRowTableRows({
				tables,
				rendered,
				stepState: {
					get flags() {
						return flags;
					},
					set flags(value) {
						flags = value;
					},
				},
			});
		}
	assert.ok(flags > 0);
});

it("names the default type in each section and keeps its row", () => {
	for (const area of AREAS)
		for (const record of area.services) {
			const defaults = record.panels.parts.filter((group) => group.defaultType);
			if (!defaults.length) continue;
			const article = cardArticle(built(cardPath(area.id, record.id)), record);
			for (const group of defaults) {
				const row = [...listMarkupNodes(article)].find(
					(node) => node.attributes?.id === buildDomId(group.defaultType),
				);
				assert.ok(row, group.defaultType);
				const type = group.items.find((item) => item.id === group.defaultType);
				assert.ok(readTextContent(row).includes(type.name.text), group.id);
				const section = [...listMarkupNodes(article)].find(
					(node) => node.attributes?.id === buildDomId(record.id, group.id),
				);
				const [label, ...others] = [...listMarkupNodes(section)].filter(
					(node) => node.attributes?.["data-label"] === "panel.default",
				);
				assert.ok(label && !others.length, group.id);
				assert.equal(
					readTextContent(label.parent).trim(),
					`Default ${type.name.text}`,
					group.id,
				);
			}
		}
});

describe("the ways to a page", () => {
	it("links each brief row's name to its card's page", () => {
		const html = reference.renderBriefArea(BUSINESS, areaPath(BUSINESS.id));
		assert.equal(
			[...listMarkupNodes(parseHtml(html))].filter((node) =>
				node.attributes?.class?.split(" ").includes("is-open"),
			).length,
			1,
		);
		for (const card of BUSINESS.services)
			assert.match(
				html,
				new RegExp(
					`<div class="row-name"><a class="row-link" id="[^"]+" href="${card.id}/index.html">`,
				),
				card.id,
			);
	});

	it("gives a card's page one h1, the card's name; every other page one h1, the masthead", () => {
		const h1 = (html) => [...html.matchAll(/<h1\b[^>]*>/g)].map((m) => m[0]);
		const card = built(cardPath("storage", "amazon-s3"));
		assert.deepEqual(h1(card), [
			'<h1 id="amazon-s3--name" tabindex="-1" aria-describedby="amazon-s3--short-name">',
		]);
		assert.ok(
			card.includes(
				'id="amazon-s3--short-name" class="visually-hidden">Amazon S3</span>',
			),
		);
		for (const path of [HOME, areaPath("storage"), areaPath("developer-tools")])
			assert.equal(h1(built(path)).length, 1, path);
	});
});

describe("a card's page", () => {
	it("shows the situation of a part's row (AWS Backup's use-4)", () => {
		assert.ok(
			built(cardPath("storage", "aws-backup")).includes(
				FIELD(
					"cloudsoup/areas/storage.json#services[id=aws-backup].statements[id=use-4].situation",
				),
			),
		);
	});

	it("uses a double hyphen for each slash in a card’s part fragment", () => {
		const lost = [];
		for (const area of AREAS) {
			for (const card of area.services) {
				const html = built(cardPath(area.id, card.id));
				const ids = new Set(
					[...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]),
				);
				const parts = card.panels.parts.flatMap((section) =>
					section.items.flatMap((item) => [item, ...item.options]),
				);
				for (const part of parts)
					if (part.legacyId && !ids.has(part.legacyId))
						lost.push(part.legacyId);
			}
		}
		assert.deepEqual(lost, []);
	});

	it("names EFS Standard in cost-vs-1 without linking to a part of the same card", () => {
		const html = built(cardPath("storage", "amazon-efs"));
		const at = html.indexOf(
			FIELD(
				"cloudsoup/areas/storage.json#services[id=amazon-efs].statements[id=cost-vs-1].claim",
			),
		);
		assert.ok(at > 0);
		const line = html.slice(at, html.indexOf("</p>", at));
		assert.match(line, EFS_STANDARD_PATTERN);
		assert.doesNotMatch(line, HREF_AMAZON_EFS_STANDARD_PATTERN);
	});

	it("links a row's target that is a service of another area to its card's page (AWS Storage Gateway's requires-1 to Amazon VPC)", () => {
		const html = built(cardPath("storage", "aws-storage-gateway"));
		const at = html.indexOf(
			FIELD(
				"cloudsoup/areas/storage.json#services[id=aws-storage-gateway].statements[id=requires-1].claim",
			),
		);
		assert.ok(at > 0);
		assert.ok(
			html
				.slice(at, html.indexOf("</p>", at))
				.includes('href="../../networking/amazon-vpc/index.html"'),
		);
	});

	it("puts capabilities in no group under Settings where the card has no group of them, under Other settings beside one", () => {
		assert.match(
			built(cardPath("databases", "amazon-dynamodb")),
			ID_AMAZON_DYNAMODB_SETTINGS_PATTERN,
		);
		assert.match(
			built(cardPath("storage", "aws-backup")),
			ID_AWS_BACKUP_OTHER_PATTERN,
		);
	});

	it("uses the local area name on the card’s area link", () => {
		const row = built(cardPath("storage", "amazon-s3")).match(
			LI_CLASS_SIDE_AREA_PATTERN,
		)[0];
		assert.ok(row.includes(FIELD("cloudsoup/areas/storage.json#name")), row);
		assert.ok(row.includes('href="../index.html"'), row);
	});
});

describe("Previous and Next", () => {
	const steps = (path) => {
		const html = built(path);
		const link = (id) =>
			html.match(
				new RegExp(
					`<a class="action-button quiet-button step" id="${id}" href="([^"]+)"`,
				),
			)?.[1] ?? null;
		return [link("prev"), link("next")];
	};

	it("keeps reading-order links on service pages", () => {
		const storage = AREAS.find((area) => area.id === "storage");
		assert.deepEqual(steps(areaPath("storage")), [null, null]);
		assert.ok(
			steps(cardPath(storage.id, storage.services[0].id)).every(Boolean),
		);
	});

	it("steps an area’s last card on to the first service of the next area", () => {
		const storage = AREAS.find((area) => area.id === "storage");
		const databases = AREAS.find((area) => area.id === "databases");
		assert.equal(
			steps(cardPath("storage", storage.services.at(-1).id))[1],
			`../../databases/${databases.services[0].id}/index.html`,
		);
	});

	it("gives the first view no Previous and the last service no Next", () => {
		assert.equal(steps(areaPath(AREAS[0].id))[0], null);
		assert.equal(
			steps(
				AREAS.flatMap((area) =>
					area.services.map((card) => cardPath(area.id, card.id)),
				).at(-1),
			)[1],
			null,
		);
	});

	it("names a card in another area by its short name and its area", () => {
		const area = AREAS.find((selectedArea) => selectedArea.id === "storage");
		const html = built(cardPath(area.id, area.services[0].id));
		const prev = html.slice(
			html.indexOf('id="prev"'),
			html.indexOf("</a>", html.indexOf('id="prev"')),
		);
		const last = byId.get(
			AREAS.find(
				(selectedArea) => selectedArea.id === "containers",
			).services.at(-1).id,
		);
		assert.ok(
			prev.includes(FIELD(last.shortName.ref)) &&
				prev.includes(FIELD("cloudsoup/areas/containers.json#name")),
			prev,
		);
	});
});
