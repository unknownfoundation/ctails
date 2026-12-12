// Compare the current unknown words with the pending word list; a new word or a stale entry fails.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BUFFER_SIZE = 32 * 1024 * 1024;
const tool = fileURLToPath(
	new URL("../node_modules/cspell/bin.mjs", import.meta.url),
);
const pendingFile = new URL("../cspell-pending.txt", import.meta.url);
const words = (text) => text.trim().split(/\r?\n/).filter(Boolean);

try {
	const pending = new Set(words(readFileSync(pendingFile, "utf8")));
	const run = spawnSync(
		process.execPath,
		[
			tool,
			"lint",
			"--config",
			"cspell.json",
			"--no-config-search",
			"--no-progress",
			"--no-color",
			"--words-only",
			"--unique",
		],
		{
			encoding: "utf8",
			maxBuffer: BUFFER_SIZE,
		},
	);
	if (run.stderr) console.error(run.stderr.trimEnd());
	if (run.error || run.signal || ![0, 1].includes(run.status))
		throw new Error(
			"CSpell execution failed: " +
				(run.error?.message ?? run.signal ?? run.status),
		);
	const summary =
		/^CSpell: Files checked: (?<files>\d+), Issues found: (?<issues>\d+) in \d+ files?(?: with (?<errors>\d+) errors?)?\.$/m.exec(
			run.stderr,
		);
	if (!summary || Number(summary.groups.files) === 0)
		throw new Error("CSpell returned no nonempty file count");
	const { files, issues, errors = "0" } = summary.groups;
	if (Number(errors) !== 0)
		throw new Error("CSpell reported " + errors + " operational errors");
	const unknown = new Set(words(run.stdout).map((word) => word.toLowerCase()));
	if (
		Number(issues) < unknown.size ||
		run.status !== Number(unknown.size > 0)
	) {
		throw new Error("CSpell count or exit differs from the reported words");
	}
	const added = [...unknown].filter((word) => !pending.has(word)).sort();
	const fixed = [...pending].filter((word) => !unknown.has(word)).sort();
	for (const word of added)
		console.error(
			"new word: " +
				word +
				"; fix its spelling or review the accepted dictionary",
		);
	for (const word of fixed)
		console.error("fixed word: " + word + "; remove it from the pending list");
	const findings = added.length + fixed.length;
	console.log(
		"spelling: " +
			files +
			" files checked, " +
			unknown.size +
			" pending words, " +
			findings +
			" baseline mismatches",
	);
	process.exitCode = Number(findings > 0);
} catch (error) {
	console.error("spelling: execution failed: " + error.message);
	process.exitCode = 2;
}
