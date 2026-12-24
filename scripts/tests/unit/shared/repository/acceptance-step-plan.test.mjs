import assert from "node:assert/strict";
import { it } from "node:test";
import { planSteps } from "../../../../shared/repository/acceptance-step-plan.mjs";

const RETIRED_SHARED_KEPT_TEST_MJS_PATTERN =
	/(?:retired|shared\/kept)\.test\.mjs/;

const ROOT = "/script-selection";

it("the acceptance plan includes an indexed rename and omits a staged deletion", () => {
	const files = [`${ROOT}/tests/unit/cloudsoup/kept.test.mjs`];
	const groupFiles = [`${ROOT}/tests/unit/shared/moved.test.mjs`];
	const commands = planSteps("cloudsoup", { files, groupFiles });
	const selected = commands.filter(({ name }) =>
		["unit", "shared"].includes(name),
	);
	assert.deepEqual(
		selected.map(({ args }) => args.slice(3)),
		[files, groupFiles],
	);
	assert.doesNotMatch(
		JSON.stringify(selected),
		RETIRED_SHARED_KEPT_TEST_MJS_PATTERN,
	);
});
