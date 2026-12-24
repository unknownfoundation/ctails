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

export const readToolTestSubjects = (path, source, sourcePrefix) => {
	const subjects = new Set();
	for (const { node } of readScriptNodes(parseScript(source, path))) {
		const reference = readString(node);
		if (!MODULE_EXTENSION.test(reference ?? "")) continue;
		const subject = RELATIVE_IMPORT.test(reference)
			? posix.join(posix.dirname(path), reference)
			: reference;
		if (subject.startsWith(sourcePrefix)) subjects.add(subject);
	}
	return [...subjects].sort(calculateTextOrder);
};

const listToolMirrorFindings = (
	tests,
	subjectsOf,
	{ layout, exclusions, testFile },
) => {
	const prefix = layout.siteToolTests + "/";
	const usedExclusions = new Set();
	const findings = [];
	for (const path of tests) {
		if (!testFile.test(path)) {
			findings.push(`${path}: put test helpers in ${layout.siteTestSupport}/`);
			continue;
		}
		const folder = posix.dirname(path.slice(prefix.length));
		const subjectFolder = posix.join(layout.siteTests, folder);
		if (
			subjectsOf(path).some(
				(subject) => posix.dirname(subject) === subjectFolder,
			)
		)
			continue;
		if (Object.hasOwn(exclusions, path)) usedExclusions.add(path);
		else
			findings.push(`${path}: mirror a referenced test tool under ${prefix}`);
	}
	for (const [path, reason] of Object.entries(exclusions)) {
		if (typeof reason !== "string" || !reason.trim())
			findings.push(`${path}: give the test-place exclusion a reason`);
		else if (tests.includes(path) && !usedExclusions.has(path))
			findings.push(`${path}: drop the unused test-place exclusion`);
	}
	return findings;
};

export const listProofLayoutFindings = (
	{ unit, tools, support, subjectsOf },
	settings,
) => {
	const { layout, unitFolders, testFile } = settings;
	const findings = listToolMirrorFindings(tools, subjectsOf, settings);
	for (const path of unit) {
		const [folder, member] = path
			.slice(layout.siteUnitPrefix.length)
			.split("/");
		if (!(member && unitFolders.includes(folder)))
			findings.push(
				`${path}: ${layout.siteUnitPrefix} mirrors site and shared source folders`,
			);
	}
	for (const path of support)
		if (testFile.test(path))
			findings.push(`${path}: test support holds only support files`);
	return findings.sort(calculateTextOrder);
};
