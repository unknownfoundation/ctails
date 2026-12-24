// Report source nodes, imports, shared state and reached concerns as TSV.
// Usage: [--root=<folder>]

import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import { formatTsv } from "../../shared/repository/format-tsv.mjs";
import { writeOutputLine } from "../../shared/repository/output-lines.mjs";
import { readSourceInventory } from "../../shared/repository/read-source-inventory.mjs";
import { readNodeFacts } from "./read-node-facts.mjs";

const COLUMNS = ["site", "kind", "node", "observation", "target", "evidence"];

const readBoundary = (fact) => fact?.feature ?? fact?.domain ?? fact?.path;

const listReachable = (start, facts) => {
	const reached = new Set();
	const work = [start];
	while (work.length) {
		const path = work.pop();
		if (reached.has(path)) continue;
		reached.add(path);
		for (const { target } of facts.get(path)?.imports ?? [])
			if (facts.has(target)) work.push(target);
	}
	return reached;
};

const readNodeRows = (fact, facts) => {
	const { site, path, kind, imports, concerns, state } = fact;
	const rows = [[site, kind, path, "node", readBoundary(fact), ""]];
	for (const { target, names, line } of imports) {
		const boundary = readBoundary(facts.get(target));
		rows.push([
			site,
			kind,
			path,
			boundary === readBoundary(fact) ? "internal-import" : "boundary-import",
			target,
			`${line}: ${names.join(", ")}`,
		]);
		for (const binding of facts.get(target)?.state ?? []) {
			if (
				binding.shared &&
				(names.includes(binding.name) || names.includes("*"))
			)
				rows.push([
					site,
					kind,
					path,
					"shared-state-import",
					`${target}#${binding.name}`,
					line,
				]);
		}
	}
	for (const binding of state)
		rows.push([
			site,
			kind,
			path,
			binding.shared ? "shared-state-owner" : "module-state",
			binding.name,
			binding.line,
		]);
	for (const [concern, lines] of concerns)
		rows.push([
			site,
			kind,
			path,
			"direct-concern",
			concern,
			[...lines].join(", "),
		]);
	for (const target of listReachable(path, facts)) {
		if (target === path) continue;
		for (const concern of facts.get(target).concerns.keys())
			rows.push([site, kind, path, "reached-concern", concern, target]);
	}
	return rows;
};

const readDomainGroups = (facts) => {
	const groups = new Map();
	for (const fact of facts.values()) {
		const boundary = fact.feature ?? fact.domain;
		if (!boundary) continue;
		if (!groups.has(boundary)) groups.set(boundary, []);
		groups.get(boundary).push(fact);
	}
	return groups;
};

const readDomainMemberRows = (path, fact, { facts, moduleRows }) => {
	const { site, feature } = fact;
	const kind = feature ? "feature" : "shared-domain";
	const rows = [[site, kind, path, "member", fact.path, ""]];
	for (const { target } of fact.imports)
		if (readBoundary(facts.get(target)) !== path)
			rows.push([site, kind, path, "boundary-import", target, fact.path]);
	for (const concern of fact.concerns.keys())
		rows.push([site, kind, path, "direct-concern", concern, fact.path]);
	for (const [, , , observation, target, evidence] of moduleRows.get(
		fact.path,
	)) {
		if (
			["shared-state-import", "shared-state-owner", "reached-concern"].includes(
				observation,
			)
		)
			rows.push([
				site,
				kind,
				path,
				observation,
				target,
				`${fact.path}: ${evidence}`,
			]);
	}
	return rows;
};

const readDomainRows = (facts, moduleRows) =>
	[...readDomainGroups(facts)].flatMap(([path, members]) => {
		const { site, feature } = members[0];
		return [
			[site, feature ? "feature" : "shared-domain", path, "node", "", ""],
			...members.flatMap((fact) =>
				readDomainMemberRows(path, fact, { facts, moduleRows }),
			),
		];
	});

export const buildNodeInventory = (files) => {
	const facts = new Map(readNodeFacts(files).map((fact) => [fact.path, fact]));
	const moduleRows = new Map(
		[...facts.values()].map((fact) => [fact.path, readNodeRows(fact, facts)]),
	);
	const rows = [...moduleRows.values()]
		.flat()
		.concat(readDomainRows(facts, moduleRows));
	return formatTsv(
		COLUMNS,
		rows.sort((left, right) =>
			calculateTextOrder(left.join("\t"), right.join("\t")),
		),
	);
};

if (import.meta.main) {
	const { files } = readSourceInventory(process.argv.slice(2));
	writeOutputLine(buildNodeInventory(files));
}
