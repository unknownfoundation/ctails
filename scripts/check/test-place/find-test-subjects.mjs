// A direct source reference is the observable subject of a unit test; fixture execution can be indirect.
import { posix } from "node:path";
import {
	parseScript,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const MODULE_EXTENSION = /\.m?js$/;
const RELATIVE_IMPORT = /^\.\.?\//;
const UNIT_TEST_EXTENSION = /\.test\.mjs$/;
const CALLABLE_NODES = new Set([
	"ArrowFunctionExpression",
	"ClassDeclaration",
	"ClassExpression",
	"FunctionDeclaration",
	"FunctionExpression",
]);
const DECLARATION_NODES = new Set([
	"EmptyStatement",
	"ExportAllDeclaration",
	"ExportDefaultDeclaration",
	"ExportNamedDeclaration",
	"FunctionDeclaration",
	"ImportDeclaration",
	"VariableDeclaration",
]);

const readCallableNames = (declarations) =>
	new Set(
		declarations.flatMap((node) => {
			if (CALLABLE_NODES.has(node.type)) return node.id ? [node.id.name] : [];
			if (node.type !== "VariableDeclaration") return [];
			return node.declarations.flatMap(({ id, init }) =>
				id.type === "Identifier" && CALLABLE_NODES.has(init?.type)
					? [id.name]
					: [],
			);
		}),
	);

const isLogicModule = (path, source) => {
	const { body } = parseScript(source, path);
	const callableNames = readCallableNames(body);
	return body.some((node) => {
		if (!DECLARATION_NODES.has(node.type)) return true;
		if (
			node.type !== "ExportNamedDeclaration" &&
			node.type !== "ExportDefaultDeclaration"
		)
			return false;
		if (
			node.type === "ExportNamedDeclaration" &&
			node.specifiers.some(({ local }) => callableNames.has(local.name))
		)
			return true;
		if (!node.declaration) return false;
		if (CALLABLE_NODES.has(node.declaration.type)) return true;
		return [...readScriptNodes(node.declaration)].some(
			({ node: member }) =>
				CALLABLE_NODES.has(member.type) ||
				(member.type === "CallExpression" &&
					callableNames.has(member.callee.name)),
		);
	});
};

export const listUnitMirrorFindings = (
	modules,
	tests,
	{ sourcePrefix, unitPrefix },
) => {
	const unitPaths = new Set(tests);
	const subjectPaths = new Set();
	const findings = [];

	for (const { path, source } of modules) {
		if (!isLogicModule(path, source)) continue;
		const stem = path.slice(sourcePrefix.length).replace(MODULE_EXTENSION, "");
		const expected = unitPrefix + stem + ".test.mjs";
		subjectPaths.add(expected);
		if (!unitPaths.has(expected))
			findings.push(`${path}: add the unit test ${expected}`);
	}
	for (const path of unitPaths) {
		if (subjectPaths.has(path)) continue;
		const stem = path.slice(unitPrefix.length).replace(UNIT_TEST_EXTENSION, "");
		findings.push(`${path}: no logic module at ${sourcePrefix + stem}`);
	}
	return findings.sort(calculateTextOrder);
};

export const readTestSubjects = (path, source, sourcePrefix) => {
	const subjects = new Set();

	for (const { node } of readScriptNodes(parseScript(source, path))) {
		if (node.type !== "ImportDeclaration" && node.type !== "ImportExpression")
			continue;

		const specifier = readString(node.source);
		if (!RELATIVE_IMPORT.test(specifier ?? "")) continue;

		const subject = posix.join(posix.dirname(path), specifier);
		if (subject.startsWith(sourcePrefix) && MODULE_EXTENSION.test(subject))
			subjects.add(subject);
	}

	return [...subjects].sort(calculateTextOrder);
};

const isWithinFolder = (path, folder) => {
	return path === folder || path.startsWith(folder + "/");
};

const resolveSubjectFolder = (
	{ path, subjects },
	{ sourcePrefix, unitPrefix, familyFolder },
) => {
	const owner = path.slice(unitPrefix.length).split("/")[0];
	const family = familyFolder.slice(sourcePrefix.length);
	const folders = subjects.map((subject) =>
		posix.dirname(subject.slice(sourcePrefix.length)),
	);
	const matchingOwner = folders.filter((folder) =>
		isWithinFolder(folder, owner),
	);
	const hasForeignOwner = folders.some(
		(folder) =>
			folder !== "." &&
			!isWithinFolder(folder, family) &&
			!isWithinFolder(folder, owner),
	);
	const selected =
		matchingOwner.length && !hasForeignOwner ? matchingOwner : folders;
	const first = selected[0];

	if (!first || first === ".") return;

	for (let folder = first; folder !== "."; folder = posix.dirname(folder))
		if (selected.every((peer) => isWithinFolder(peer, folder))) return folder;
};

export const listMisplacedTests = (tests, settings) => {
	const population = new Map();
	const owned = [];
	const unplaced = [];

	for (const test of tests) {
		if (!test.path.startsWith(settings.unitPrefix)) continue;
		const folder = resolveSubjectFolder(test, settings);
		if (!folder) {
			unplaced.push({
				path: test.path,
				reason: test.subjects.length
					? "direct imports do not identify one owning source folder"
					: "no direct reference to a source module",
			});
			continue;
		}
		owned.push({ ...test, folder });
		for (let parent = folder; parent !== "."; parent = posix.dirname(parent))
			population.set(parent, (population.get(parent) ?? 0) + 1);
	}

	const observations = [];

	for (const { path, folder } of owned) {
		let destination = folder;
		while (destination.includes("/") && population.get(destination) < 2)
			destination = posix.dirname(destination);

		const expected = settings.unitPrefix + destination;
		if (posix.dirname(path) === expected) continue;

		observations.push({
			path,
			subject: expected,
			message: `${path}: place the unit test beside proofs in ${expected}/`,
		});
	}

	return { observations, owned: owned.length, unplaced };
};
