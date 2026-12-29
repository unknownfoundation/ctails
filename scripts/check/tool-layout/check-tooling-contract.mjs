// Repository command declarations and their checked-in documentation must agree.
import { posix } from "node:path";
import { parse } from "yaml";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import {
	listCommandUsages,
	readOpeningComment,
} from "../../shared/repository/command-metadata.mjs";
import { parseScript } from "../../shared/syntax/read-program.mjs";

const PACKAGE = "package.json";

const HOOK = "lefthook.yml";

const WORKFLOW = ".github/workflows/pages.yml";

const COMMAND_GUIDE = "docs/development/commands.md";

const TEST_GUIDE = "docs/development/tests.md";

const NODE_GUARD = "scripts/shared/require-node-version.mjs";

const MUTATION_COMMAND = "test:mutation";

const GATE_SETTINGS = "scripts/run/gates/settings.mjs";

const PLAYWRIGHT = "node_modules/@playwright/test/cli.js";

const ACCEPTANCE = "scripts/run/site-acceptance.mjs";

const FORMATTER = "node_modules/.bin/biome";

const FORMAT_STAGED =
	FORMATTER +
	" check --write --staged --no-errors-on-unmatched --linter-enabled=false --assist-enabled=false";

const PACKAGE_FIELDS = [
	"name",
	"version",
	"private",
	"type",
	"engines",
	"scripts",
	"devDependencies",
];

const COMMAND_NAMES =
	/^(?:build|check(?::review-build)?|design-system|serve|test|(?:build|release|report|setup|test):[a-z]+(?:-[a-z]+)*|test:browser:cloud(?:balloon|forest|soup|sunset)(?::(?:desktop|phone))?)$/;

const CI_COMMAND = /^npm (?:run ([a-z:-]+)|test)(?:\s|$)/;

const GUIDE_RELEASE = /npm version <patch\|minor\|major> --no-git-tag-version/;

const GUIDE_CHECK =
	/new check[^\n]*scripts\/check\/[^\n]*all\.mjs[^\n]*plant[^\n]*package\.json/i;

const NODE_PIN = /^(\d+)\.\d+\.\d+$/;

const RETIRED_SOURCE_PATH = /src\/site(?:\/|[." \x27]|$)/;

const COMMAND_PATH =
	/\bnode(?: --test(?: --test-reporter=tap)?)? ((?:[\w-]+\/)*(?:scripts|tests)\/[\w./-]+\.mjs)\b/g;

const BARE_COMMAND_PATH =
	/\busage:\s*(?:node )?([\w-]+\.mjs)\b|^\s*(?:\/\/)?\s*node ([\w-]+\.mjs)\b/g;

const TEST_SYNOPSIS =
	/^\s*(?:\/\/|\*)|\busage:|\bassert\..*not built|\b(?:console\.(?:log|error)|throw new Error)\(/;

const REQUIRED_COMMANDS = [
	"scripts/build/stylesheets/stylesheets.mjs",
	"tests/unit/cloudforest/features/table/engine/layout/table-layout.test.mjs",
];

const NODE_ENTRIES = [
	"scripts/run/gates/gates.mjs",
	"scripts/run/script-tests/script-tests.mjs",
	"scripts/build/product/product.mjs",
	"scripts/build/site/site.mjs",
	"scripts/build/fonts/fonts.mjs",
	"scripts/build/schema/schema.mjs",
	"scripts/build/wordmarks/wordmarks.mjs",
	"scripts/serve/local-server/local-server.mjs",
	"scripts/check/all.mjs",
];

export const TOOLING_CONTRACT_PATHS = Object.freeze({
	package: PACKAGE,
	formatter: FORMATTER,
	files: Object.freeze([HOOK, WORKFLOW, COMMAND_GUIDE, TEST_GUIDE]),
});

const readNodeMajor = (source) =>
	parseScript(source, NODE_GUARD)
		.body.flatMap((node) => node.declarations ?? [])
		.find(({ id }) => id.name === "REQUIRED_NODE_MAJOR")?.init?.value;

const importsNodeGuard = (entry, source) =>
	parseScript(source, entry).body.some(
		(node) =>
			node.type === "ImportDeclaration" &&
			node.specifiers.length === 0 &&
			posix.join(posix.dirname(entry), node.source.value) === NODE_GUARD,
	);

const checkPackage = (manifest, sources, findings) => {
	if (Object.keys(manifest).join("/") !== PACKAGE_FIELDS.join("/"))
		findings.push(`${PACKAGE}: keep package fields in their declared order`);
	const commands = Object.keys(manifest.scripts ?? {});
	if (commands.join("/") !== commands.toSorted(calculateTextOrder).join("/"))
		findings.push(`${PACKAGE}: sort command names alphabetically`);
	for (const name of commands)
		if (!COMMAND_NAMES.test(name))
			findings.push(`${PACKAGE}: ${name} is not a supported command name`);
	if (
		manifest.scripts?.["check:review-build"] !==
		"node scripts/check/all.mjs --review-build"
	)
		findings.push(`${PACKAGE}: declare the review-build checks`);
	if (
		manifest.scripts?.[MUTATION_COMMAND] !==
		"node scripts/run/mutation-tests/mutation-tests.mjs"
	)
		findings.push(`${PACKAGE}: declare the manual mutation command`);

	const packageMajor = NODE_PIN.exec(manifest.engines?.node ?? "")?.[1];
	const nodeMajor = readNodeMajor(sources.get(NODE_GUARD) ?? "");
	if (!packageMajor || packageMajor !== nodeMajor)
		findings.push(
			`${PACKAGE}: pin the exact Node version required by ${NODE_GUARD}`,
		);
	for (const entry of NODE_ENTRIES)
		if (!importsNodeGuard(entry, sources.get(entry) ?? ""))
			findings.push(
				`${entry}: import the Node version guard before command work`,
			);
};

const checkGuides = (commandGuide, testGuide, findings) => {
	const release =
		commandGuide.split("## Release Version\n")[1]?.split("\n## ")[0] ?? "";
	if (
		!(
			GUIDE_RELEASE.test(release) &&
			release.includes("commit titles since the last raise") &&
			release.includes("commit hook")
		)
	)
		findings.push(
			`${COMMAND_GUIDE}: document version increments and the commit hook`,
		);
	if (!GUIDE_CHECK.test(testGuide))
		findings.push(
			`${TEST_GUIDE}: document check discovery, its plant and the package rule`,
		);
};

const checkCommandReferenceLine = (
	line,
	location,
	{ commands, findings, hasPath },
) => {
	if (RETIRED_SOURCE_PATH.test(line))
		findings.push(`${location}: retired workspace path`);
	for (const [, address] of line.matchAll(COMMAND_PATH)) {
		commands.add(address);
		if (!hasPath(address))
			findings.push(`${location}: missing command ${address}`);
	}
	for (const [, usage, command] of line.matchAll(BARE_COMMAND_PATH)) {
		const address = usage ?? command;
		if (!hasPath(address))
			findings.push(`${location}: missing command ${address}`);
	}
};

const checkWorkflowCommands = (workflow, scripts, findings) => {
	for (const [job, configuration] of Object.entries(
		parse(workflow)?.jobs ?? {},
	)) {
		if (!Array.isArray(configuration?.steps)) continue;
		for (const [index, step] of configuration.steps.entries()) {
			if (typeof step?.run !== "string" || step.run === "npm ci") continue;
			const command = CI_COMMAND.exec(step.run);
			const name = command && (command[1] ?? "test");
			if (name === "test" || name?.startsWith("test:"))
				findings.push(
					`${WORKFLOW}: ${job} step ${index + 1} must keep tests manual`,
				);
			else if (!(name && Object.hasOwn(scripts, name)))
				findings.push(
					`${WORKFLOW}: ${job} step ${index + 1} needs a declared npm command`,
				);
		}
	}
};

export const checkToolingContract = ({
	sources,
	manifest,
	formatterExists,
}) => {
	const findings = [];
	const hookSource = sources.get(HOOK) ?? "";
	const workflow = sources.get(WORKFLOW) ?? "";
	const jobs = parse(hookSource)?.["pre-commit"]?.jobs;
	if (
		!Array.isArray(jobs) ||
		jobs.length !== 2 ||
		jobs[0]?.run !== FORMAT_STAGED ||
		jobs[0]?.stage_fixed !== true ||
		jobs[1]?.run !== "npm run check" ||
		jobs[1]?.stage_fixed !== undefined
	)
		findings.push(`${HOOK}: format and restage before the check wall`);
	if (!formatterExists)
		findings.push(`${HOOK}: missing staged formatter ${FORMATTER}`);
	for (const [path, source] of [
		[HOOK, hookSource],
		[WORKFLOW, workflow],
	])
		if (source.includes(MUTATION_COMMAND))
			findings.push(`${path}: keep mutation tests manual`);
	checkWorkflowCommands(workflow, manifest.scripts ?? {}, findings);
	checkPackage(manifest, sources, findings);
	checkGuides(
		sources.get(COMMAND_GUIDE) ?? "",
		sources.get(TEST_GUIDE) ?? "",
		findings,
	);
	return findings;
};

export const checkCommandReferences = (files, hasPath) => {
	const commands = new Set();
	const findings = [];
	for (const { path, source } of files) {
		if (
			path.endsWith(".mjs") &&
			listCommandUsages(readOpeningComment(source, path)).length
		)
			commands.add(path);
		const isTest =
			path.startsWith(REPOSITORY_LAYOUT.siteUnitPrefix) ||
			(path.startsWith(REPOSITORY_LAYOUT.siteTestPrefix) &&
				path.endsWith(".test.mjs")) ||
			path.startsWith(`${REPOSITORY_LAYOUT.siteTestSupport}/`) ||
			(path.startsWith("scripts/") && path.endsWith(".test.mjs"));
		for (const [index, line] of source.split("\n").entries()) {
			// A fixture string may name a command in the fixture’s own tree.
			if (isTest && !TEST_SYNOPSIS.test(line)) continue;
			checkCommandReferenceLine(line, `${path}:${index + 1}`, {
				commands,
				findings,
				hasPath,
			});
		}
	}
	for (const path of REQUIRED_COMMANDS)
		if (!commands.has(path)) findings.push(`${path}: missing command synopsis`);
	return findings.sort(calculateTextOrder);
};

export const checkAcceptanceRoutes = ({ registered, routes }) => {
	const findings = [];
	if (!registered.includes("interface-words"))
		findings.push(
			GATE_SETTINGS +
				": the check group must discover the interface-word source check",
		);
	for (const { product, args, visits } of routes)
		if (
			args?.[0] !== PLAYWRIGHT ||
			args[1] !== "test" ||
			!args.includes(`tests/browser/${product}/`) ||
			!visits.some(
				({ kind, product: owner }) =>
					kind === "interface words" && owner === product,
			)
		)
			findings.push(
				`${ACCEPTANCE}: no interface-word address plan for ${product}`,
			);
	if (!routes.length)
		findings.push(`${ACCEPTANCE}: no public site has an acceptance plan`);
	return findings;
};
