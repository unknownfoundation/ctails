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
const BUILD_TEST_EXTENSION = /\.build\.mjs$/;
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
	{
		sourcePrefix,
		unitPrefix,
		additionalUnitPrefixes = [],
		boundaryProofPrefix,
		namedSubjectFolders = false,
	},
) => {
	const prefixes = [unitPrefix, ...additionalUnitPrefixes];
	if (boundaryProofPrefix) prefixes.push(boundaryProofPrefix);
	const subjectPaths = new Map();
	const provedStems = new Set();
	const findings = [];

	for (const { path, source } of modules) {
		if (!isLogicModule(path, source)) continue;
		const stem = path.slice(sourcePrefix.length).replace(MODULE_EXTENSION, "");
		subjectPaths.set(stem, path);
	}
	for (const path of new Set(tests)) {
		const prefix = prefixes.find((value) => path.startsWith(value));
		if (!prefix) {
			findings.push(`${path}: outside the configured test mirrors`);
			continue;
		}
		const stem = path.slice(prefix.length).replace(UNIT_TEST_EXTENSION, "");
		if (prefix === boundaryProofPrefix && !subjectPaths.has(stem)) continue;
		const subject = subjectPaths.has(stem) ? stem : posix.dirname(stem);
		if (
			subjectPaths.has(subject) &&
			(subject === stem || namedSubjectFolders)
		) {
			provedStems.add(subject);
			continue;
		}
		findings.push(`${path}: no logic module at ${sourcePrefix + stem}`);
	}
	for (const [stem, path] of subjectPaths) {
		if (!provedStems.has(stem))
			findings.push(`${path}: add the unit test ${unitPrefix + stem}.test.mjs`);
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

// A test of a test tool lies in the tool's own folder; a build test belongs to the integration folder.
const listToolBesideFindings = (tests, subjectsOf, { layout }) =>
	tests.flatMap((path) => {
		if (BUILD_TEST_EXTENSION.test(path))
			return [`${path}: put a build test in ${layout.siteIntegrationPrefix}`];
		const folder = posix.dirname(path);
		return subjectsOf(path).some((subject) => posix.dirname(subject) === folder)
			? []
			: [`${path}: lie beside the test tool it references`];
	});

export const listProofLayoutFindings = (
	{
		unit,
		tools,
		subjectsOf,
		fixtures = [],
		misplacedToolTests = [],
		misplacedRunners = [],
	},
	settings,
) => {
	const {
		layout,
		unitFolders,
		siteFolders = [],
		browserRunnerFixtures = [],
	} = settings;
	const findings = listToolBesideFindings(tools, subjectsOf, settings);
	for (const path of misplacedRunners)
		findings.push(
			`${path}: put the runner in scripts/run/ or its proof in scripts/tests/`,
		);
	for (const path of misplacedToolTests)
		findings.push(
			`${path}: put the tool test in ${layout.toolUnitPrefix} or ${layout.toolIntegrationPrefix}`,
		);
	for (const path of fixtures) {
		if (layout.siteRunnerShelf.test(path)) continue;
		if (browserRunnerFixtures.includes(path)) continue;
		const relative = path.slice(layout.siteTestFixtures.length + 1).split("/");
		if (
			path.startsWith(`${layout.siteTestFixtures}/`) &&
			relative.length === 2 &&
			siteFolders.includes(relative[0])
		)
			continue;
		findings.push(
			`${path}: put a site fixture in ${layout.siteTestFixtures}/<site>/ or ${layout.siteTestFixtures}/shared/`,
		);
	}
	for (const path of unit) {
		if (layout.siteRunnerShelf.test(path)) continue;
		const [folder, member] = path
			.slice(layout.siteUnitPrefix.length)
			.split("/");
		if (path.includes("/fixtures/")) continue;
		if (!(member && unitFolders.includes(folder)))
			findings.push(
				`${path}: ${layout.siteUnitPrefix} mirrors site and shared source folders`,
			);
	}
	return findings.sort(calculateTextOrder);
};
