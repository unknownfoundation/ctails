import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareCardHeading } from "../../../../../../src/cloudsoup/features/reference/engine/card-heading.mjs";

it("marks an identical short name on a full area but not on a brief area", () => {
	const card = {
		id: "service",
		name: { text: "Service" },
		shortName: { text: "Service" },
		definitions: [],
	};
	assert.deepEqual(prepareCardHeading(card, { form: "full" }), {
		hasIdenticalName: true,
		marksShortName: true,
		hasExpansion: false,
		shortId: "service--short-name",
		definitions: [],
	});
	assert.equal(
		prepareCardHeading(card, { form: "brief" }).marksShortName,
		false,
	);
});

it("keeps definitions and purposes distinct in their original order", () => {
	const definition = { kind: "definition" };
	const purpose = { kind: "purpose" };
	const card = {
		id: "service",
		shortName: { text: "Name" },
		name: { text: "Full name" },
		definitions: [definition, purpose],
	};
	assert.deepEqual(prepareCardHeading(card, { form: "full" }).definitions, [
		{ record: definition, kind: "def" },
		{ record: purpose, kind: "purpose" },
	]);
});
