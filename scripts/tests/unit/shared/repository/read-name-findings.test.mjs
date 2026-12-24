import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readNameFindings,
	readNameRules,
} from "../../../../shared/repository/read-name-findings.mjs";

it("uses the declared role and closed verb rules, including a same-word candidate", () => {
	const rules = readNameRules(
		"## Generic verbs\n| paint | Draw | No value |\n| read | Read | Existing |\n## Verbs by role\n| Views | paint |\n## Vocabulary\n### Allowed short forms\n| id | Identifier |\n",
		"| seat | Place |\n| seat | Person |\n",
	);
	const row = {
		site: "soup",
		role: "views",
		kind: "export",
		path: "src/soup/views/seat.mjs",
		line: 1,
		detail: "callable",
	};
	const findings = readNameFindings(
		[
			{ ...row, name: "paintSeat" },
			{ ...row, name: "readSeat" },
			{ ...row, name: "connectSeat" },
		],
		rules,
	);
	assert.ok(
		findings.some(
			({ kind, name }) => kind === "role-verb" && name === "readSeat",
		),
	);
	assert.ok(
		findings.some(
			({ kind, name }) => kind === "verb-dictionary" && name === "connectSeat",
		),
	);
	assert.ok(
		findings.some(
			({ kind, name }) =>
				kind === "same-word-candidate" && name === "paintSeat",
		),
	);
	assert.ok(
		!findings.some(
			({ kind, name }) => kind === "role-verb" && name === "paintSeat",
		),
	);
});

it("keeps registered scale tokens, generated filenames and coordinate and index short forms", () => {
	const rules = readNameRules(
		"## Generic verbs\n| paint | Draw | No value |\n## Verbs by role\n| Views | paint |\n### Allowed short forms\n| x | coordinate |\n| y | coordinate |\n| i | index |\n| j | index |\n",
		"",
	);
	const scalePath = "src/shared/tokens/scale.tokens.mjs";
	const usePath = "src/cloudsoup/views/scale.css";
	const rows = [
		{ path: scalePath, name: "--space-1", kind: "custom-property" },
		{ path: scalePath, name: "--easing-in-out", kind: "custom-property" },
		{ path: usePath, name: "--space-1", kind: "custom-property" },
		{ path: usePath, name: "--easing-in-out", kind: "custom-property" },
		{ path: "src/cloudsoup/data.js", name: "data.js", kind: "file" },
		{ path: "src/cloudsoup/views/scale.mjs", name: "x", kind: "binding" },
		{ path: "src/cloudsoup/views/scale.mjs", name: "i", kind: "binding" },
	];
	const findings = readNameFindings(rows, rules);
	assert.deepEqual(findings, []);
});
