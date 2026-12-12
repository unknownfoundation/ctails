// A rule is a candidate only if every alternative needs a missing class.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { makeTree, removeTrees } from "../checks/tree.mjs";

const tool = fileURLToPath(
	new URL("../../../scripts/inventory/unused-css.mjs", import.meta.url),
);
describe("unused CSS", () => {
	after(removeTrees);
	it("reports every missing alternative and keeps the matching, optional and script-created classes", () => {
		const root = makeTree({
			"index.html":
				'<main class="page"><script>document.body.className="inline"</script></main>',
			"second.html": '<p class="other"></p>',
			"app.js": "el.classList.add('open', 'state-' + id)",
			"page.css": `@media screen { .gone, .other .absent { color:red } }
        .open,.gone {} .other {} .inline {} .state-ready {} .page:not(.gone) {}
        :is(.gone, .other) {} [title=".gone"] {} @keyframes slide { from {} to {} }`,
		});
		const run = spawnSync(process.execPath, [tool, root], { encoding: "utf8" });
		assert.equal(run.status, 0, run.stderr);
		assert.match(
			run.stdout,
			/\.gone, \.other \.absent.*absent class per selector: gone, absent/,
		);
		assert.match(
			run.stdout,
			/2 pages, 1 stylesheets, 8 rules read, 1 possibly unused rules/,
		);
	});
});
