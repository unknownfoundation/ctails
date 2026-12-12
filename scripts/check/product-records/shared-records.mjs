// Reconcile the family intake record, credits and shared record identities.
import { openSourceFiles } from "../../repository/source-files.mjs";
import { checkClosedSets } from "./closed-sets.mjs";

const CREDITS = {
	cloudballoon: "about.json",
	cloudforest: "about/credits.json",
	cloudsoup: "index.json",
	cloudsunset: "about/site.json",
};

export function checkSharedRecords(reader, soup, product) {
	const tasks = reader.record(product, "task-ids.json");
	if (tasks) reader.judge(product, "task-ids.json").index(tasks);
	checkClosedSets(reader, product);

	const source = reader.record(product, "source.json");
	if (source) {
		const { equal } = reader.judge(product, "source.json");
		// Any sibling's intake record should carry the same identifier as this product.
		const peer = product === "cloudsoup" ? "cloudsunset" : "cloudsoup";
		const other = reader.record(peer, "source.json");
		if (other)
			equal(
				source.fingerprint,
				other.fingerprint,
				"$.fingerprint",
				"intake fingerprint must agree with " + peer,
			);
	}

	const file = CREDITS[product];
	const about = reader.record(product, file);
	if (!about) return;
	const { equal, expect, index } = reader.judge(product, file);
	const assets = index(about.assets, (row) => row.id, "$.assets");
	if (soup.index && product !== "cloudsoup") {
		const projected = new Map(
			soup.index.assets.map((row) => [
				row.id,
				{
					id: row.id,
					credit: row.credit?.text ?? null,
					licence: row.licence,
					licence_address: row.licenceAddress,
					source_address: row.sourceAddress,
				},
			]),
		);
		equal(
			[...assets.keys()].sort(),
			[...projected.keys()].sort(),
			"$.assets",
			"credit identities must match the family credits",
		);
		for (const [i, row] of about.assets.entries()) {
			const expected = projected.get(row.id);
			if (!expected) continue;
			for (const key of Object.keys(expected))
				equal(
					row[key],
					expected[key],
					"$.assets[" + i + "]." + key,
					"credit field must match the family asset " + row.id,
				);
		}
		equal(
			about.aws,
			soup.index.aws,
			"$.aws",
			"AWS source addresses must agree across the family",
		);
	}
	if (product === "cloudsoup") {
		const path = "src/shared/assets/fonts/fonts.css";
		let css;
		try {
			css = openSourceFiles(reader.root).readFile(path, "utf8");
		} catch (error) {
			expect(false, "$.assets", path + ": " + error.message);
			return;
		}
		const fonts = new Set(
			[...css.matchAll(/url\(["']?(?:\.\/)?([a-z0-9-]+)\//g)].map(
				(match) => match[1],
			),
		);
		for (const id of fonts)
			expect(
				assets.has(id),
				"$.assets",
				"bundled font " + id + " must have a credit record",
			);
		for (const [i, asset] of about.assets.entries()) {
			if (asset.licence === "ofl-1.1")
				expect(
					fonts.has(asset.id),
					"$.assets[" + i + "].id",
					"font credit must match the bundled font folder",
				);
		}
	}
}
