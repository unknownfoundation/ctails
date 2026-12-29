// The data beside the build supplies facts that stay readable in the pseudo-locale.
import { SHARED_PATHS } from "../../../../../../scripts/shared/config/command-paths.mjs";
import { PRODUCT_FEATURES } from "../../../../../../scripts/shared/config/product-features.mjs";
import { join } from "node:path";
import {
	readDataFolder,
	readSourceFolder,
} from "../../../../../../src/shared/build/places.mjs";
import { buildSourceFileReader } from "../../../../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	readProductRecordValue,
	resolveProductRecordPath,
	resolveSourceRecordPath,
} from "../../../../../../src/shared/build/source-record.mjs";
import { indexFacts } from "./words.mjs";

const AMAZON_AWS_PATTERN = /^(?:Amazon|AWS) /;

const addStrings = (value, facts) => {
	if (typeof value === "string") {
		const word = value.trim();
		if (word) facts.add(word);
	} else if (value && typeof value === "object") {
		for (const child of Object.values(value)) addStrings(child, facts);
	}
};

export const pageFacts = (root, product) => {
	const sources = buildSourceFileReader(root);
	const listRecords = (folder) =>
		sources.entries(folder).flatMap((entry) => {
			const path = join(folder, entry.name);

			if (entry.isDirectory()) {
				return listRecords(path);
			}
			if (
				(entry.name.endsWith(".json") || entry.name.endsWith(".mjs")) &&
				!entry.name.endsWith(".schema.json")
			) {
				return [path];
			}
			return [];
		});
	const records = [
		join(root, readDataFolder(), product),
		join(
			root,
			readSourceFolder(),
			product,
			PRODUCT_FEATURES.sourceFiles.convertedRecords,
		),
	];
	const files = records.flatMap(listRecords);

	if (!files.length)
		throw new Error(
			`${product}: no product records for the interface-word state check`,
		);

	const facts = new Set();

	for (const file of files)
		addStrings(readProductRecordValue(sources.read(file, "utf8"), file), facts);
	if (product === "cloudforest") {
		const settings = resolveSourceRecordPath(
			join(root, readSourceFolder(), product, SHARED_PATHS.productSettingsFile),
			sources.exists,
		);

		addStrings(readSourceRecord(sources.read(settings, "utf8")), facts);
		const names = resolveProductRecordPath(product, "setup/names.json", {
			exists: sources.exists,
		});
		addStrings(
			readProductRecordValue(sources.read(names, "utf8"), names),
			facts,
		);
		const pages = resolveProductRecordPath(product, "deck/pages.json", {
			exists: sources.exists,
		});
		for (const { service } of readProductRecordValue(
			sources.read(pages, "utf8"),
			pages,
		)) {
			// The collected sets and the card captions show the name without the maker's prefix.
			facts.add(
				(service.short_name ?? service.name).replace(AMAZON_AWS_PATTERN, ""),
			);
		}
	}

	return facts;
};

export const factsForAddress = (facts, url) => {
	const query = new URL(url).searchParams.get("search");

	return indexFacts(query ? [...facts, query] : facts);
};
