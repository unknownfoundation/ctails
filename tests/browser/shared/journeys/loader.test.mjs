import assert from "node:assert/strict";
import { test, usingBrowser } from "../support/register-case.mjs";
import { CASES, runLoader } from "../support/loader/run.mjs";

for (const origin of ["from a file", "from a local host"]) {
	for (const [title] of CASES) {
		test(
			`${origin}: ${title} @desktop`,
			usingBrowser(async () => {
				assert.equal(await runLoader([], title, origin), 0);
			}),
		);
	}
}
