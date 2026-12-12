// A verdict source belongs to the line its choice cites.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveLinkSources as linkSources } from "../../../src/cloudballoon/managers/session/evidence.mjs";

describe("linkSources", () => {
	const card = { area: "storage", service: "example" };
	const otherCard = { area: "compute", service: "distinct" };
	const recorded = "https://docs.aws.amazon.com/example/deciding.html";
	const services = {
		"storage/example": {
			href: "../cloudsoup/storage/example/",
			name: "Example",
			field: "cards#example",
		},
		"compute/distinct": {
			href: "../cloudsoup/compute/distinct/",
			name: "Distinct",
			field: "cards#distinct",
		},
	};
	const question = {
		id: "example",
		field: "questions#example",
		rests_on: ["deciding"],
		choices: [
			{ text: "One", statement: { pointer: "uncited" } },
			{ text: "Two", statement: { pointer: "deciding" } },
		],
		thread: [
			{ pointer: "uncited", card, pages: [] },
			{ pointer: "deciding", card: otherCard, pages: [recorded] },
		],
	};

	it("RR.06 R054 a choice with no page uses its own card without borrowing another line’s page", () => {
		const { card: source, awsPage } = linkSources({
			question,
			index: 0,
			explanation: "statement",
			services,
		});
		assert.equal(source.address, "../cloudsoup/storage/example/");
		assert.equal(awsPage, undefined);
	});

	it("RR.06 R054 a cited choice keeps the page from its own line", () => {
		const { card: source, awsPage } = linkSources({
			question,
			index: 1,
			explanation: "statement",
			services,
		});
		assert.equal(source.address, "../cloudsoup/compute/distinct/");
		assert.equal(awsPage.address, recorded);
		assert.equal(awsPage.standsOn, "questions#example.thread[1].pages[0]");
	});
});
