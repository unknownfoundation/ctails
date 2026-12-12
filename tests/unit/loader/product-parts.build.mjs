// Every product delivers the parts named by its build manifest.
import { it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { readPart, resolveParts } from "../../../scripts/build/parts.mjs";
import {
	archive,
	buildArchive,
	PRODUCTS,
	readJson,
} from "../build/archive.mjs";

it("P178 delivers exactly the current parts declared by each product", (t) => {
	const root = archive(t);
	const games = ["flash", "ladder", "collect", "last-card"];
	const balloon = readJson(root, "data/cloudballoon/catalogue.json");
	const forest = readJson(root, "data/cloudforest/deck/areas.json");
	const expected = {
		cloudballoon: balloon.areas
			.filter(
				(area) =>
					readJson(root, "data/cloudballoon/areas/" + area + ".json").questions
						.length,
			)
			.sort(),
		cloudsoup: ["search-index"],
		cloudforest: [
			"answer-index",
			"end",
			"table",
			...forest
				.filter((area) => area.cards.length)
				.map((area) => "deck-" + area.id),
			// the rules are pages of their own, so the table loads only each game's reviews
			"game-last-card",
			...games.map((game) => "review-" + game),
		].sort(),
		cloudsunset: [],
	};
	for (const site of PRODUCTS) {
		const output = buildArchive(root, site);
		const config = readJson(root, "src/" + site + "/pages/config.mjs");
		const names = expected[site];
		assert.deepEqual(
			(resolveParts(root, site, config.parts)?.files ?? [])
				.map((part) => part.name)
				.sort(),
			names,
			site,
		);
		const folder = join(output, "parts");
		if (!names.length) {
			assert.equal(existsSync(folder), false, site);
			continue;
		}
		const delivered = readdirSync(folder).sort();
		assert.deepEqual(
			delivered,
			[...names.map((name) => name + ".js"), "parts.js", "parts.json"].sort(),
			site,
		);
		const listed = readJson(folder, "parts.json").parts;
		assert.deepEqual(
			listed.map((part) => part.name),
			names,
			site,
		);
		for (const { name, file, bytes } of listed) {
			const text = readFileSync(join(folder, file), "utf8");
			assert.equal(Buffer.byteLength(text), bytes, file);
			assert.ok(Object.hasOwn(readPart({ name, text }), "content"), file);
		}
	}
});
