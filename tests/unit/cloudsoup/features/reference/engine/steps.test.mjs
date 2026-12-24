// Navigation follows the area index across area boundaries.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	listOrderedReferencePages,
	resolveAdjacentCards as stepsOf,
} from "../../../../../../src/cloudsoup/features/reference/engine/steps.mjs";

const AMAZON_GONE_PATTERN = /amazon-gone/;

const area = (id, cards = []) => ({
	id,
	services: cards.map((card) => ({ id: card })),
});
const AREAS = [
	area("containers", ["amazon-ecs", "amazon-ecr"]),
	area("storage", ["amazon-ebs", "amazon-s3", "aws-elastic-disaster-recovery"]),
	area("developer-tools"),
	area("databases", ["amazon-rds"]),
];
const VIEWS = listOrderedReferencePages(AREAS);
const name = (view) => {
	if (view === null) {
		return null;
	}
	if (view.kind === "area") {
		return view.area.id;
	}
	return view.card.id;
};
const steps = (key) => {
	const { previous, next } = stepsOf(VIEWS, key);
	return [name(previous), name(next)];
};

describe("orderViews", () => {
	it("lays each area's overview, then its cards, in the areas' order", () => {
		assert.deepEqual(VIEWS.map(name), [
			"containers",
			"amazon-ecs",
			"amazon-ecr",
			"storage",
			"amazon-ebs",
			"amazon-s3",
			"aws-elastic-disaster-recovery",
			"developer-tools",
			"databases",
			"amazon-rds",
		]);
	});

	it("names each view's area, and a card's area beside it", () => {
		const s3 = VIEWS.find(
			(view) => view.kind === "card" && view.card.id === "amazon-s3",
		);
		assert.equal(s3.area.id, "storage");
	});
});

describe("stepsOf", () => {
	it("steps between service cards across areas, including an empty area", () => {
		assert.deepEqual(steps({ kind: "card", id: "amazon-ebs" }), [
			"amazon-ecr",
			"amazon-s3",
		]);
		assert.deepEqual(
			steps({ kind: "card", id: "aws-elastic-disaster-recovery" }),
			["amazon-s3", "amazon-rds"],
		);
	});

	it("ends the service reading order at its first and last card", () => {
		assert.deepEqual(steps({ kind: "card", id: "amazon-ecs" }), [
			null,
			"amazon-ecr",
		]);
		assert.deepEqual(steps({ kind: "card", id: "amazon-rds" }), [
			"aws-elastic-disaster-recovery",
			null,
		]);
	});

	it("refuses a view the order does not hold", () => {
		assert.throws(
			() => stepsOf(VIEWS, { kind: "card", id: "amazon-gone" }),
			new RegExp(AMAZON_GONE_PATTERN),
		);
	});
});
