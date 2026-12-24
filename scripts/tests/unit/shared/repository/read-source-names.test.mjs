import assert from "node:assert/strict";
import { it } from "node:test";
import { readSourceNames } from "../../../../shared/repository/read-source-names.mjs";

it("distinguishes authored CSS, bindings, storage and dynamic class evidence", () => {
	const storage = "src/shared/config/storage-keys.mjs";
	const rows = readSourceNames(
		[
			{
				path: "src/soup/config/choice.mjs",
				source: "export let STATE; export default { choiceCount: 2 };",
			},
			{
				path: "src/soup/style.css",
				source: "/* .ignored */ .heading { color: var(--ink); }",
			},
			{
				path: "src/soup/page.mjs",
				source:
					'element.className = dynamic; element.addEventListener("click", press);',
			},
			{
				path: storage,
				source:
					'export default { keys: [{ key: "sound", holds: "preference", retired: ["old-sound"] }] };',
			},
		],
		storage,
	);
	const subjects = rows.map(({ kind, name }) => `${kind}:${name}`);
	for (const name of [
		"export:STATE",
		"setting:choiceCount",
		"class:heading",
		"custom-property:--ink",
		"event:click",
		"storage-key:sound",
		"storage-retired-key:old-sound",
		"class-unresolved:<computed class>",
	])
		assert.ok(subjects.includes(name), name);
	assert.ok(!subjects.includes("class:ignored"));
});
