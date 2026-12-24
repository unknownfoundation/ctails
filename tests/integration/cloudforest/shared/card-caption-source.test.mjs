// A card's caption is decided in one place, the shared card component: a hand, the pile, the centre, Flash's board, a window and
// the deck page all take what it returns. This reads the app's own sources, so a second decider fails here and not in a frame.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { calculateTextOrder } from "../../../../scripts/shared/repository/calculate-text-order.mjs";
import { PRODUCT_FEATURES } from "../../../../scripts/shared/config/product-features.mjs";
import {
	listSourceEntries,
	resolveSourcePath,
} from "../../../../scripts/shared/testing/roots.mjs";

const STRIP_HIDDEN_PATTERN = /stripHidden/;

const PAGE_SERVICE_SHORT_SERVICE_PATTERN =
	/page\.service\b(?!\.id\b)|page\.shortService|shortService/;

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
	"build/content/content.mjs",
	"build/content/select-held-forest-records.mjs",
	"features/table/managers/board-presentation.mjs",
	"features/ending/views/ending-report.mjs",
];

const filesUnder = (folder) =>
	folder === PRODUCT_FEATURES.sourceFiles.convertedRecords
		? []
		: listSourceEntries(join(siteSourceFolder, folder)).flatMap((entry) =>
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
			FILES_READING_SERVICE_NAME.toSorted(calculateTextOrder),
		);
	});
});
