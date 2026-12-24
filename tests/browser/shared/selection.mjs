// Each site owns its page-path prefix. Call the selector once per site in site order so
// an all-sites run continues the round-robin across site boundaries.
import { existsSync, readFileSync } from "node:fs";
import { flag, knownAs } from "../../../scripts/shared/testing/roots.mjs";

const pageNames = (value) => {
	if (value === null) return null;
	if (existsSync(value)) {
		return new Set(
			readFileSync(value, "utf8")
				.split(/[\r\n,]/)
				.map((name) => name.trim())
				.filter(Boolean),
		);
	}
	const names = value.split(",").map((name) => name.trim());
	if (!names.every((name) => name.endsWith(".html"))) {
		throw new Error(
			`--only expects HTML page paths or an existing list file: "${value}"`,
		);
	}
	return new Set(names);
};

const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

export const stateSelector = (args) => {
	const pages = pageNames(flag(args, "only", null));
	const shard = flag(args, "shard", null);
	if (args.includes("--only") || args.includes("--shard"))
		throw new Error("expected --only=<list> or --shard=i/n");
	if (shard === null)
		return (cases) =>
			pages ? cases.filter(({ page }) => pages.has(page)) : cases;
	const [index, count] = shard.split("/").map(Number);
	if (
		!/^[1-9]\d*\/[1-9]\d*$/.test(shard) ||
		!Number.isSafeInteger(count) ||
		index > count
	) {
		throw new Error(`invalid --shard=${shard}: expected 1 <= i <= n`);
	}
	let offset = 0;
	return (cases) => {
		const candidates = pages
			? cases.filter(({ page }) => pages.has(page))
			: cases;
		const sorted = [...candidates].sort(
			(a, b) => order(a.page, b.page) || order(a.state ?? "", b.state ?? ""),
		);
		const addresses = [...new Set(sorted.map(knownAs))];
		const assigned = new Set(
			addresses.filter((_, i) => (offset + i) % count === index - 1),
		);
		offset += addresses.length;
		return sorted.filter((entry) => assigned.has(knownAs(entry)));
	};
};

export const runnerSelector = (args) => {
	try {
		return stateSelector(args);
	} catch (error) {
		console.error(error.message);
		process.exit(2);
	}
};
