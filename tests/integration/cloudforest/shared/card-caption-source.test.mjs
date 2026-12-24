// A card's caption is decided in one place, the shared card component: a hand, the pile, the centre, Flash's board, a window and
// the deck page all take what it returns. This reads the app's own sources, so a second decider fails here and not in a frame.
import {
	listSourceEntries,
	resolveSourcePath,
} from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { compareAsText } from "../../../support/compare-as-text.mjs";

const STRIP_HIDDEN_PATTERN = /stripHidden/;
const PAGE_SERVICE_SHORT_SERVICE_PATTERN =
	/page\.service\b|page\.shortService|shortService/;
const UNKNOWN_SERVICE_OBSCURED_SERVICE_PATTERN =
	/unknownService|obscured-service/;
const SERVICE_NAME_TABLE_CARD_PATTERN = /\.service-name\b|TABLE_CARD_RECORDS/;
const ID_LOCK_PATTERN = /id="i-lock"/;
const SPAN_CLASS_CAPTION_PATTERN = /<span class="caption/;

const siteSourceFolder = fileURLToPath(
	new URL("../../../../src/cloudforest/", import.meta.url),
);
const SOURCE_FOLDERS = [
	"build",
	"features",
	"shared",
	"adapters",
	"engine",
	"styles",
	"config",
	"locales",
];
const SOURCE_FILE = /\.(?:mjs|js|css|json)$/;
const CARD_COMPONENT = "shared/card.mjs";

// the files that read a field of a card's service, each for a job that is not a caption
const FILES_READING_SERVICE_IS_ANSWER = [
	"build/content/game-data.mjs",
	"features/table/managers/board-presentation.mjs",
];
const FILES_READING_SERVICE_NAME = [
	"features/table/managers/board-presentation.mjs",
	"features/ending/views/ending-report.mjs",
];

const filesUnder = (folder) =>
	listSourceEntries(join(siteSourceFolder, folder)).flatMap((entry) =>
		entry.isDirectory()
			? filesUnder(join(folder, entry.name))
			: [join(folder, entry.name)],
	);
const sources = SOURCE_FOLDERS.flatMap(filesUnder).filter((file) =>
	SOURCE_FILE.test(file),
);
const sourcesMentioning = (pattern) =>
	sources.filter((file) =>
		pattern.test(
			readFileSync(resolveSourcePath(join(siteSourceFolder, file)), "utf8"),
		),
	);

describe("Where a card's caption is decided", () => {
	it("reads the app's sources: more than a hundred, the card component among them", () => {
		assert.ok(sources.length > 100, String(sources.length));
		assert.ok(sources.includes(CARD_COMPONENT));
	});

	it("keeps each caption kind in the shared card component", () => {
		assert.deepEqual(
			sourcesMentioning(new RegExp(SPAN_CLASS_CAPTION_PATTERN)).filter(
				(file) => file !== "features/table/views/flash-board.mjs",
			),
			["shared/area-card-caption.mjs", "shared/collect-face.mjs"],
		);
	});

	it("keeps the field that says a card's service is its answer to the card component, the deck parts", () => {
		assert.deepEqual(
			sourcesMentioning(new RegExp(STRIP_HIDDEN_PATTERN)),
			FILES_READING_SERVICE_IS_ANSWER,
		);
	});

	it("lets only the files that name a service for another job read a card's service name", () => {
		const readers = sourcesMentioning(
			new RegExp(PAGE_SERVICE_SHORT_SERVICE_PATTERN),
		)
			.filter((file) => file !== CARD_COMPONENT)
			.sort();
		assert.deepEqual(
			readers,
			FILES_READING_SERVICE_NAME.toSorted(compareAsText),
		);
	});

	it("leaves no bare mark in a caption: the word and the style of the unknown service are gone", () => {
		assert.deepEqual(
			sourcesMentioning(new RegExp(UNKNOWN_SERVICE_OBSCURED_SERVICE_PATTERN)),
			[],
		);
	});

	it("removes the retired Collect caption, card-record setting and earned-card lock", () => {
		assert.deepEqual(
			sourcesMentioning(new RegExp(SERVICE_NAME_TABLE_CARD_PATTERN)),
			[],
		);
		assert.doesNotMatch(
			readFileSync(
				resolveSourcePath(join(siteSourceFolder, "assets/drawings/sprite.svg")),
				"utf8",
			),
			ID_LOCK_PATTERN,
		);
	});
});
