// Every record of Soup is checked against its schema; a record that fails, or that refers to one left out, is left out.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectHeldReference } from "../../../../../src/cloudsoup/build/content/select-held-reference.mjs";
import { buildHeldProbe } from "../../../../support/shared/build-held-probe.mjs";
import { readFixtureProductRecord } from "../../../../../scripts/shared/testing/roots.mjs";
import { readPageLocales } from "../../../../../src/cloudsoup/build/content/locales.mjs";

readPageLocales();

const CHECKED_ON_PATTERN = /checkedOn/;

const readData = (name) => {
	const schema = name.startsWith("schemas/")
		? name.slice("schemas/".length, -".schema.json".length)
		: undefined;
	let file = name;
	if (schema === "uncovered") file = "search/uncovered.json";
	else if (schema !== undefined) file = `${schema}.json`;
	return readFixtureProductRecord("cloudsoup", file, schema);
};

const select = buildHeldProbe(readData, selectHeldReference);

const listCardIds = ({ areas }) =>
	areas.flatMap(({ cards }) => cards.map(({ id }) => id));

const listLeftOutCards = ({ leftOut }) =>
	leftOut.filter(({ file }) => file.startsWith("cards/"));

describe("the records Soup holds", () => {
	const whole = select();

	it("leaves nothing out of the data as it stands", () => {
		assert.deepEqual(whole.report.leftOut, []);
	});

	it("reports an unavailable web search when selecting a held rule section", () => {
		const { held, report } = select({
			"cards/storage.json": (cards) => {
				const card = cards.find(({ id }) => id === "amazon-s3");
				card.panels.rules.find(({ id }) => id === "how-it-works").id =
					"new-rule";
				return cards;
			},
		});
		assert.deepEqual(report.leftOut, [
			{
				file: "cards/storage.json.panels.rules",
				id: "amazon-s3/new-rule",
				error: "No Search the web rule new-rule",
			},
		]);
		const card = held.areas
			.find(({ area }) => area.id === "storage")
			.cards.find(({ id }) => id === "amazon-s3");
		assert.ok(card.panels.rules.some(({ id }) => id === "new-rule"));
		assert.ok(card.panels.rules.some(({ id }) => id === "access"));
	});

	it("leaves out a card that fails its schema, each card whose lines point to it and each group whose rows describe it, and keeps the rest", () => {
		const { held, report } = select({
			"cards/storage.json": (cards) =>
				cards.map(({ checkedOn, ...card }) =>
					card.id === "amazon-efs" ? card : { checkedOn, ...card },
				),
		});
		const left = listLeftOutCards(report);
		const leftIds = new Set(left.map(({ id }) => id));
		const efs = left.find(({ id }) => id === "amazon-efs");
		assert.match(efs.error, CHECKED_ON_PATTERN);
		assert.ok(
			left.some(({ followed }) => followed?.includes("amazon-efs")),
			"a card of the family points to the card",
		);
		assert.equal(
			listCardIds(held).some((id) => leftIds.has(id)),
			false,
		);
		assert.ok(
			report.leftOut.some(({ file }) => file.endsWith(".groups")),
			"the group that compares the card is left out",
		);
		assert.ok(listCardIds(held).length > 0);
		assert.equal(
			listCardIds(held).includes("amazon-cloudfront"),
			listCardIds(whole.held).includes("amazon-cloudfront"),
		);
	});

	it("leaves out a card whose group the area lacks, and names the group", () => {
		const { report } = select({
			"cards/migration.json": (cards) =>
				cards.map((card) =>
					card.id === "aws-datasync"
						? { ...card, group: "no-such-group" }
						: card,
				),
		});
		const entry = listLeftOutCards(report).find(
			({ id }) => id === "aws-datasync",
		);
		assert.deepEqual(entry.followed, ["migration/no-such-group"]);
	});

	it("leaves out a broken bundled asset without stopping the build", () => {
		const { held, report } = select({
			"index.json": (index) => ({
				...index,
				assets: index.assets.map(({ licence, ...asset }, position) =>
					position === 0 ? asset : { licence, ...asset },
				),
			}),
		});
		assert.equal(held.index.assets.length, whole.held.index.assets.length - 1);
		assert.deepEqual(
			report.leftOut.map(({ file }) => file),
			["index.json.assets"],
		);
	});
});
