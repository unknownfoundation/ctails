// Reconcile the family intake record, credits and shared record identities.
import { checkClosedSets } from "./check-closed-sets.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const checkFamilyCredits = (about, assets, { reference, equal }) => {
	const closedSetsByField = new Map(
		reference.assets.map((row) => [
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
		[...assets.keys()].sort(calculateTextOrder),
		[...closedSetsByField.keys()].sort(calculateTextOrder),
		{
			path: "$.assets",
			meaning: "credit identities must match the family credits",
		},
	);
	for (const [i, row] of about.assets.entries()) {
		const expected = closedSetsByField.get(row.id);
		if (!expected) continue;
		for (const key of Object.keys(expected))
			equal(row[key], expected[key], {
				path: "$.assets[" + i + "]." + key,
				meaning: "credit field must match the family asset " + row.id,
			});
	}
	equal(about.aws, reference.aws, {
		path: "$.aws",
		meaning: "AWS source addresses must agree across the family",
	});
};

export const checkSharedRecords = (
	reader,
	soup,
	{ product, creditRecords },
) => {
	const policy = reader.settings.products[product] ?? {};
	const tasks = reader.record(product, reader.settings.files.taskIds);

	if (tasks) reader.judge(product, reader.settings.files.taskIds).index(tasks);
	checkClosedSets(reader, product);

	const source = reader.record(product, reader.settings.files.source);

	if (source) {
		const { equal } = reader.judge(product, reader.settings.files.source);
		const peer = policy.fingerprintPeer ?? reader.settings.sharedCreditProduct;
		const other = reader.record(peer, reader.settings.files.source);
		if (other)
			equal(source.fingerprint, other.fingerprint, {
				path: "$.fingerprint",
				meaning: "intake fingerprint must agree with " + peer,
			});
	}

	const file = creditRecords[product];
	const about = reader.record(product, file);

	if (!about) return;

	const { equal, expect, index } = reader.judge(product, file);
	const assets = index(about.assets, (row) => row.id, { path: "$.assets" });

	if (soup.index && product !== reader.settings.sharedCreditProduct)
		checkFamilyCredits(about, assets, { reference: soup.index, equal });
	if (policy.publishFonts) {
		const path = reader.settings.files.familyFontSheet;
		let css;
		try {
			css = reader.readFile(path, "utf8");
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
};
