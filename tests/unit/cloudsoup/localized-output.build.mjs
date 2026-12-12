// Translate the formats in an isolated build. Matching the English output alone cannot detect hardcoded words.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { before, after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { parse, textOf, walk } from "../../../scripts/check/html.mjs";
import { renderWord as T } from "../../../src/cloudsoup/pages/locales.mjs";
import { areas as AREAS } from "../../../src/cloudsoup/pages/read-reference.mjs";
import { copySourceTree } from "../../lib/roots.mjs";
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";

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
	const root = fileURLToPath(new URL("../../../", import.meta.url));
	const scratch = mkdtempSync(join(tmpdir(), "soup-translate-"));
	const app = "src/cloudsoup";
	const product = join(scratch, app);
	let pages;
	before(() => {
		for (const path of [
			"package.json",
			"scripts/build",
			"scripts/lib",
			"scripts/check/html.mjs",
			"scripts/repository",
		]) {
			cpSync(join(root, path), join(scratch, path), {
				recursive: true,
				verbatimSymlinks: true,
				filter: (file) => basename(file) !== "dist",
			});
		}
		copySourceTree(scratch, [
			app,
			"src/shared",
			"data/" + app.split("/").at(-1),
		]);
		assert.equal(
			realpathSync(join(scratch, "scripts/lib/schema.mjs")),
			join(realpathSync(scratch), "scripts/build/schema.mjs"),
		);
		function translate(folder, name, changes) {
			const path = openSourceFiles(scratch).resolvePhysicalFile(
				join(folder, "locales", name + ".json"),
			);
			let words;
			try {
				words = JSON.parse(readFileSync(path, "utf8"));
			} catch (error) {
				if (error.code !== "ENOENT") throw error;
				words = {};
			}
			writeFileSync(path, JSON.stringify({ ...words, ...changes }));
		}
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
		const storage = openSourceFiles(scratch).locate(
			join(product, "../../data/cloudsoup/cards/storage.json"),
		);
		const cards = JSON.parse(readFileSync(storage, "utf8"));
		const [card] = cards;
		card.formerNames = [
			{
				text: "Example former name",
				ref: card.name.ref.replace(/\.name$/, ".former_names[0]"),
			},
		];
		writeFileSync(storage, JSON.stringify(cards));
		const run = spawnSync(
			process.execPath,
			[openSourceFiles(scratch).locate(join(product, "build.mjs"))],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 0, run.stdout + run.stderr);
		const registry = JSON.parse(
			openSourceFiles(scratch).read(join(product, "pages.json")),
		);
		pages = Object.keys(registry.pages).map((path) =>
			readFileSync(join(scratch, "dist", path), "utf8"),
		);
	});
	after(() => rmSync(scratch, { recursive: true, force: true }));
	const has = (pattern) => pages.some((html) => pattern.test(html));
	it("uses whole page and card titles, including slot order", () => {
		assert.ok(has(/<title\b[^>]*>Cloud Soup TitleX Storage<\/title>/));
		assert.ok(
			has(
				/<title\b[^>]*>Cloud Soup CardX Storage \/ Amazon Elastic File System<\/title>/,
			),
		);
	});
	it("uses the shared month in the card date", () => {
		const [year, , day] = CARD_DAY.split("-");
		assert.ok(has(new RegExp(`${Number(day)} MonthX ${year}<\\/time>`)));
	});
	it("localizes the steps landmark and the order of a step and its context", () => {
		assert.ok(has(/aria-label="StepsX"/));
		assert.ok(has(/StepX/));
	});
	it("localizes the About name and tagline and the credits", () => {
		const about = [...walk(parse(pages[0]))].find(
			(n) => n.attributes?.class === "about-sheet-body",
		);
		assert.ok(
			[...walk(about)].some(
				(node) =>
					node.name === "p" &&
					/^An unofficial reference for AWS services DotX Cloud Soup$/.test(
						textOf(node),
					),
			),
			textOf(about),
		);
		assert.ok(textOf(about).includes("FacesX"));
	});
	it("uses the list format for the parts sharing a figure", () => {
		assert.ok(
			pages.some((html) =>
				[...html.matchAll(/<p class="fig-of">([\s\S]*?)<\/p>/g)].some(
					([, body]) => body.includes("CommaX"),
				),
			),
		);
	});
	it("localizes an empty cell and the mark before a reason", () => {
		assert.ok(has(/CellX<\/span>/));
		assert.ok(has(/ReasonX /));
	});
	it("allows a former name and a licence link to change position", () => {
		assert.ok(has(/<\/span> FormerX<\/span>/));
		assert.ok(has(/DefaultX<\/span>/));
		assert.ok(has(/<\/a> FacesX/));
	});
	it("fails a missing word by its complete key", () =>
		assert.throws(() => T("site.untranslated"), /site\.untranslated/));
});
