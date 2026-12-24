// Translate the formats in an isolated build. Matching the English output alone cannot detect hardcoded words.
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import assert from "node:assert/strict";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { before, after, describe, it } from "node:test";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { renderWord as T } from "../../../src/cloudsoup/build/content/locales.mjs";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import {
	buildIsolatedSite,
	copyIsolatedSiteInputs,
} from "../../support/shared/isolated-site-build.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

const FACES_X_PATTERN = /<\/a> FacesX/;

const NAME_PATTERN = /\.name$/;

const TITLE_CLOUD_SOUP_TITLE_X_PATTERN =
	/<title\b[^>]*>Cloud Soup TitleX Storage<\/title>/;

const TITLE_CLOUD_SOUP_CARD_X_PATTERN =
	/<title\b[^>]*>Cloud Soup CardX Storage \/ Amazon Elastic File System<\/title>/;

const ARIA_LABEL_STEPS_X_PATTERN = /aria-label="StepsX"/;

const STEP_X_PATTERN = /StepX/;

const UNOFFICIAL_REFERENCE_AWS_SERVICES_PATTERN =
	/^An unofficial reference for AWS services DotX Cloud Soup$/;

const CELL_X_SPAN_PATTERN = /CellX<\/span>/;

const REASON_X_PATTERN = /ReasonX /;

const SPAN_FORMER_X_PATTERN = /<\/span> FormerX<\/span>/;

const DEFAULT_X_SPAN_PATTERN = /DefaultX<\/span>/;

const SITE_UNTRANSLATED_PATTERN = /site\.untranslated/;

const MONTH_KEYS = [
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec",
];

// the day of the check of the first dated card: a card the data has not checked shows no day
const CARD_DAY = AREAS.flatMap((area) => area.services).find(
	(card) => card.checkedOn,
).checkedOn.day;

describe("Soup reads visitor wording from the locales", () => {
	const scratch = buildTestScratch("soup-translate-");
	const product = join(scratch, "src/cloudsoup");
	let pages;
	before(() => {
		copyIsolatedSiteInputs(scratch, "cloudsoup");
		const translate = (folder, name, changes) => {
			const path = buildSourceFileReader(scratch).resolvePhysicalFile(
				join(folder, "locales", `${name}.mjs`),
			);
			let words;
			try {
				words = readSourceRecord(readFileSync(path, "utf8"));
			} catch (error) {
				if (error.code !== "ENOENT") throw error;
				words = {};
			}
			writeFileSync(path, renderSourceRecord({ ...words, ...changes }));
		};
		translate(join(scratch, "src/shared"), "month", {
			[MONTH_KEYS[Number(CARD_DAY.split("-")[1]) - 1]]: "MonthX",
		});
		translate(product, "site", {
			pageTitle: "{site} TitleX {page}",
			cardTitle: "{site} CardX {area} / {card}",
		});
		translate(product, "steps", {
			navigation: "StepsX",
			context: "{place} StepX {step}",
		});
		translate(join(scratch, "src/shared"), "page", { separator: "DotX" });
		translate(product, "format", {
			pair: "{second} {mark} {first}",
			list: "{item}{comma} {list}",
			comma: "CommaX",
		});
		translate(product, "panel", { emptyCell: "CellX" });
		translate(product, "service", { reason: "ReasonX {reason}" });
		translate(product, "overview", { formerly: "{name} FormerX" });
		translate(product, "panel", { default: "DefaultX" });
		translate(product, "credits", { faces: "{licence} FacesX" });
		const storage = buildSourceFileReader(scratch).locate(
			join(product, "../../data/cloudsoup/cards/storage.json"),
		);
		const cards = JSON.parse(readFileSync(storage, "utf8"));
		const [card] = cards;
		card.formerNames = [
			{
				text: "Example former name",
				ref: card.name.ref.replace(NAME_PATTERN, ".former_names[0]"),
			},
		];
		writeFileSync(storage, JSON.stringify(cards));
		buildIsolatedSite(scratch, "cloudsoup");
		const registry = readPageRegistry(
			join(product, "page-registry.mjs"),
			buildSourceFileReader(scratch).read,
		);
		pages = Object.keys(registry.pages).map((path) =>
			readFileSync(join(scratch, "dist", path), "utf8"),
		);
	});
	after(() => rmSync(scratch, { recursive: true, force: true }));
	const has = (pattern) => pages.some((html) => pattern.test(html));
	it("uses whole page and card titles, including slot order", () => {
		assert.ok(has(new RegExp(TITLE_CLOUD_SOUP_TITLE_X_PATTERN)));
		assert.ok(has(new RegExp(TITLE_CLOUD_SOUP_CARD_X_PATTERN)));
	});
	it("uses the shared month in the card date", () => {
		const [year, , day] = CARD_DAY.split("-");
		assert.ok(has(new RegExp(`${Number(day)} MonthX ${year}<\\/time>`)));
	});
	it("localizes the steps landmark and the order of a step and its context", () => {
		assert.ok(has(new RegExp(ARIA_LABEL_STEPS_X_PATTERN)));
		assert.ok(has(new RegExp(STEP_X_PATTERN)));
	});
	it("localizes the About name and tagline and the credits", () => {
		const about = [...listMarkupNodes(parseHtml(pages[0]))].find(
			(n) => n.attributes?.class === "about-sheet-body",
		);
		assert.ok(
			[...listMarkupNodes(about)].some(
				(node) =>
					node.name === "p" &&
					UNOFFICIAL_REFERENCE_AWS_SERVICES_PATTERN.test(readTextContent(node)),
			),
			readTextContent(about),
		);
		assert.ok(readTextContent(about).includes("FacesX"));
	});
	it("uses the list format for the parts sharing a figure", () => {
		assert.ok(
			pages.some((html) =>
				[...html.matchAll(/<p class="figure-of">([\s\S]*?)<\/p>/g)].some(
					([, body]) => body.includes("CommaX"),
				),
			),
		);
	});
	it("localizes an empty cell and the mark before a reason", () => {
		assert.ok(has(new RegExp(CELL_X_SPAN_PATTERN)));
		assert.ok(has(new RegExp(REASON_X_PATTERN)));
	});
	it("allows a former name and a licence link to change position", () => {
		assert.ok(has(new RegExp(SPAN_FORMER_X_PATTERN)));
		assert.ok(has(new RegExp(DEFAULT_X_SPAN_PATTERN)));
		assert.ok(has(new RegExp(FACES_X_PATTERN)));
	});
	it("fails a missing word by its complete key", () =>
		assert.throws(
			() => T("site.untranslated"),
			new RegExp(SITE_UNTRANSLATED_PATTERN),
		));
});
