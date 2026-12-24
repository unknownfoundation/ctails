// Setup may use only a quiz area whose groups and names belong to it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { requireQuizArea } from "../../../../../../src/cloudballoon/features/quiz/adapters/question-parts.mjs";

it("returns the validated quiz area itself", () => {
	const area = {
		id: "storage",
		areaName: { name: "Storage", field: "name" },
		groups: {
			objects: { area: "storage", name: "Objects", field: "name" },
		},
	};
	assert.equal(requireQuizArea(area, "storage"), area);
	assert.throws(() => requireQuizArea(area, "compute"), {
		message: "Invalid quiz area compute",
	});
});
