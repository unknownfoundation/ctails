import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildInstalledRecordValues,
	expectRecordsPass,
} from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const balloon = "data/cloudballoon/";

test("a thread may cite a card from a different area", () => {
	const values = buildInstalledRecordValues();
	const staged = values.root;

	const parts = values
		.listFiles(join(staged, balloon, "areas"))
		.map((file) =>
			JSON.parse(values.readBytes(join(staged, balloon, "areas", file))),
		);

	assert.ok(
		parts.some((part) =>
			part.questions.some((question) =>
				question.thread.some((line) => line.card.area !== part.id),
			),
		),
	);
	expectRecordsPass(values.check());
});
