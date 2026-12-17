import assert from "node:assert/strict";

import { it } from "node:test";
import { buildOutputWriters } from "../../../../shared/repository/output-lines.mjs";

it("writes formatted output and problem lines to their original streams", () => {
	const stdout = [];
	const stderr = [];
	const { writeOutputLine, writeProblemLine } = buildOutputWriters({
		stdout: { write: (text) => stdout.push(text) },
		stderr: { write: (text) => stderr.push(text) },
	});

	writeOutputLine("result %d: %s", 2, "ready");
	writeOutputLine();
	writeProblemLine("diagnostic", { code: 2 });
	writeProblemLine("first\nsecond");

	assert.equal(stdout.join(""), "result 2: ready\n\n");
	assert.equal(stderr.join(""), "diagnostic { code: 2 }\nfirst\nsecond\n");
});
