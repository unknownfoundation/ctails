// Source-reader debt is held by exact identities so a new finding is never hidden by a previous one.
import { join } from "node:path";
import { ROOT, only, pathExists, read } from "../lib.mjs";

const BASELINE = "tool-baselines.json";
const ROW_LENGTH = 4;

export function checkHeldSourceFindings(rule, observations, findings) {
	const file = join(ROOT, BASELINE);
	const entries = pathExists(file)
		? (JSON.parse(read(file)).sourceReader ?? [])
		: [];
	const rows = new Set();
	for (const entry of entries) {
		if (
			!Array.isArray(entry) ||
			entry.length !== ROW_LENGTH ||
			entry.some((value) => typeof value !== "string" || !value)
		) {
			throw new Error("Invalid source reader baseline row");
		}
		const [owner, path, subject] = entry;
		if (owner !== rule || (only && !path.startsWith("src/" + only + "/")))
			continue;
		const key = JSON.stringify([path, subject]);
		if (rows.has(key))
			throw new Error("Duplicate source reader baseline row: " + key);
		rows.add(key);
	}
	for (const { path, subject, message } of observations) {
		if (!rows.delete(JSON.stringify([path, subject]))) findings.push(message);
	}
	for (const key of rows)
		findings.push(`held source finding is absent: ${key}; lower the baseline`);
}
