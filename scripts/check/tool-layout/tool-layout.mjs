// Checks tool folders, repository command contracts.
// Usage: [site] [--root=<folder>]
import { existsSync, readFileSync, readdirSync } from "node:fs";
import {
	basename,
	isAbsolute,
	join,
	posix,
	relative,
	resolve,
} from "node:path";
import { parseArgs } from "node:util";
import {
	parseScript,
	readScriptNodes,
} from "../../shared/syntax/read-program.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { CHECK_CATALOGUE } from "../../shared/config/check-catalogue.mjs";
import { listFileEntries } from "../../shared/repository/source-entries.mjs";
import { listCheckEntries } from "../../shared/repository/list-check-entries.mjs";
import {
	checkAcceptanceRoutes,
	checkCommandReferences,
	checkToolingContract,
	TOOLING_CONTRACT_PATHS,
} from "./check-tooling-contract.mjs";

const ROLES = new Set([
	"build",
	"check",
	"report",
	"run",
	"release",
	"serve",
	"shared",
]);

// The design system builds the sites, writes a page and serves both, so no single role holds it.
const SYSTEMS = new Set(["design-system"]);

const TEST_FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.browser)?\.test\.mjs$/;

const TEST_CANDIDATE = /(?:\.test|\.build)\.mjs$/;

const PRODUCT_PATH = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const COMMAND_REFERENCE_FILE = /\.(?:mjs|md|html|json)$/;

const TOOL_TEST_DIRECTORY = basename(REPOSITORY_LAYOUT.toolTestDirectory);

const TOOL_TEST_LEVELS = new Set([
	basename(REPOSITORY_LAYOUT.toolUnitPrefix),
	basename(REPOSITORY_LAYOUT.toolIntegrationPrefix),
]);

const IMPORT_NODES = new Set([
	"ImportDeclaration",
	"ExportNamedDeclaration",
	"ExportAllDeclaration",
	"ImportExpression",
]);

const isRoleFolder = (name) => ROLES.has(name) || name === TOOL_TEST_DIRECTORY;

const isToolFolder = (role, name) => ROLES.has(role) && PRODUCT_PATH.test(name);

const shouldReadChildren = (path) => {
	const [role, tool, ...rest] = path.split("/");
	if (tool === undefined) return isRoleFolder(role);
	return rest.length > 0 || isToolFolder(role, tool);
};

const readLocalImports = ({ absolutePath, path, source }) => {
	const imports = [];
	for (const { node } of readScriptNodes(
		parseScript(source, absolutePath ?? path),
	)) {
		let specifier;
		if (IMPORT_NODES.has(node.type)) {
			specifier = node.source?.value;
		} else {
			if (node.type === "CallExpression" && node.callee.name === "require") {
				specifier = node.arguments[0]?.value;
			} else {
				specifier = undefined;
			}
		}
		if (typeof specifier === "string" && specifier.startsWith("."))
			imports.push(posix.join(posix.dirname(path), specifier));
	}
	return imports;
};

const isToolSource = (source) =>
	source.endsWith(".mjs") &&
	!(TEST_CANDIDATE.test(source) || source.includes("/fixtures/"));

const readTree = (folder, scriptsDirectory) => {
	const contents = readdirSync(folder, { withFileTypes: true });
	const depth = relative(scriptsDirectory, folder).split("/").length;
	if (depth > 1)
		contents.sort((left, right) => left.name.localeCompare(right.name, "en"));
	return contents.flatMap((entry) => {
		const file = join(folder, entry.name);
		const path = relative(scriptsDirectory, file);
		if (entry.isDirectory())
			return [
				{ path, kind: "directory" },
				...(shouldReadChildren(path) ? readTree(file, scriptsDirectory) : []),
			];
		if (entry.isFile())
			return [
				{
					path,
					kind: "file",
					absolutePath: file,
					source: isToolSource(path) ? readFileSync(file, "utf8") : undefined,
				},
			];
		return [{ path, kind: "other", exists: existsSync(file) }];
	});
};

const collectSourceImports = (file, tool, usersByFolder) => {
	for (const target of readLocalImports(file)) {
		const [role, subject] = target.split("/");
		if (!subject || role === "shared" || !ROLES.has(role)) continue;
		if (role !== tool.role) continue;
		if (!tool.hasEntry || subject === tool.subject) continue;
		const targetTool = `${role}/${subject}`;
		const users = usersByFolder.get(targetTool) ?? new Set();
		users.add(tool.subject);
		usersByFolder.set(targetTool, users);
	}
};

const collectImports = (folders) => {
	const usersByFolder = new Map();
	for (const tool of folders) {
		for (const file of tool.files.filter(({ path }) => isToolSource(path)))
			collectSourceImports(file, tool, usersByFolder);
	}
	return usersByFolder;
};

const checkTestShelf = (levels, findings) => {
	for (const level of levels)
		if (
			!(
				level.kind === "directory" &&
				TOOL_TEST_LEVELS.has(posix.basename(level.path))
			)
		)
			findings.push(`${level.path} must be a tool test level`);
};

const readRoleTools = (role, { children, byPath, entries, findings }) => {
	const tools = [];
	for (const child of children.get(role) ?? []) {
		const { path, kind } = child;
		const subject = posix.basename(path);
		if (
			kind === "file" &&
			subject.endsWith(".mjs") &&
			PRODUCT_PATH.test(posix.basename(subject, ".mjs"))
		) {
			tools.push({
				role,
				subject: posix.basename(subject, ".mjs"),
				path,
				files: [child],
				hasEntry: true,
				flat: true,
			});
			continue;
		}
		if (!(kind === "directory" && isToolFolder(role, subject))) {
			findings.push(`${path} must be a named tool or helper folder`);
			continue;
		}
		const ownEntry = byPath.get(posix.join(path, `${subject}.mjs`));
		tools.push({
			role,
			subject,
			path,
			files: entries.filter(
				(entry) => entry.kind === "file" && entry.path.startsWith(`${path}/`),
			),
			hasEntry: Boolean(
				ownEntry && (ownEntry.kind !== "other" || ownEntry.exists),
			),
		});
	}
	return tools;
};

const readTools = (entries, findings) => {
	const tools = [];
	const children = new Map();
	const byPath = new Map();
	for (const entry of entries) {
		const parent = posix.dirname(entry.path);
		const siblings = children.get(parent) ?? [];
		siblings.push(entry);
		children.set(parent, siblings);
		byPath.set(entry.path, entry);
	}
	for (const { path: role, kind } of children.get(".") ?? []) {
		if (kind === "directory" && role === TOOL_TEST_DIRECTORY) {
			checkTestShelf(children.get(role) ?? [], findings);
			continue;
		}
		if (kind === "directory" && SYSTEMS.has(role)) continue;
		if (!(kind === "directory" && ROLES.has(role))) {
			findings.push(`${role} must be one of the scripts roles`);
			continue;
		}
		tools.push(...readRoleTools(role, { children, byPath, entries, findings }));
	}
	return tools;
};

const checkFiles = (tool, findings) => {
	for (const { path } of tool.files) {
		const child = posix.relative(tool.path, path);
		const name = posix.basename(path);
		if (TEST_CANDIDATE.test(name) && !TEST_FILE.test(name))
			findings.push(`${path} must use a supported test level`);
		if (TEST_FILE.test(name) && child.includes("/"))
			findings.push(`${path} must sit beside the tool entry`);
		if (name.endsWith("-fixture.mjs") && !child.startsWith("fixtures/"))
			findings.push(`${path} must sit in the tool's fixtures folder`);
	}
};

const readAcceptanceRoutes = async (root) => {
	const { planSteps } = await import(
		"../../shared/repository/acceptance-step-plan.mjs"
	);
	const { planAddresses } = await import(
		"../../../tests/browser/shared/support/addresses/plan.mjs"
	);
	const registered = listCheckEntries(
		join(root, CHECK_CATALOGUE.folder),
		CHECK_CATALOGUE,
	).map(({ name }) => name);
	const routes = await Promise.all(
		listProductsInBarOrder().map(async (product) => {
			const { visits } = await planAddresses(product, { root });
			const plan = planSteps(product, { files: [], groupFiles: [] });
			const args = plan.find((step) => step.name === "browser")?.args;
			return { product, args, visits };
		}),
	);
	return { registered, routes };
};

const readEntries = (directory) =>
	readdirSync(directory, { withFileTypes: true });

function* readCommandFiles(root) {
	const directories = [
		REPOSITORY_LAYOUT.toolFolder,
		REPOSITORY_LAYOUT.siteTests,
	];
	yield {
		path: TOOLING_CONTRACT_PATHS.package,
		source: readFileSync(join(root, TOOLING_CONTRACT_PATHS.package), "utf8"),
	};
	for (const directory of directories)
		for (const { entry, path } of listFileEntries(
			join(root, directory),
			readEntries,
		))
			if (entry.isFile() && COMMAND_REFERENCE_FILE.test(entry.name))
				yield {
					path: relative(root, path),
					source: readFileSync(path, "utf8"),
				};
}

const readRepositoryFindings = async (root, entries) => {
	const manifestPath = join(root, TOOLING_CONTRACT_PATHS.package);
	if (!existsSync(manifestPath))
		return root === resolve(ROOT)
			? [`${TOOLING_CONTRACT_PATHS.package}: missing package manifest`]
			: [];
	const sources = new Map(
		entries.flatMap(({ path, source }) =>
			source === undefined
				? []
				: [[`${REPOSITORY_LAYOUT.toolFolder}/${path}`, source]],
		),
	);
	const findings = [];
	for (const path of TOOLING_CONTRACT_PATHS.files) {
		try {
			sources.set(path, readFileSync(join(root, path), "utf8"));
		} catch (error) {
			findings.push(
				path +
					": cannot read repository contract input (" +
					error.message +
					")",
			);
		}
	}
	try {
		const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
		findings.push(
			...checkToolingContract({
				manifest,
				sources,
				formatterExists: existsSync(
					join(root, TOOLING_CONTRACT_PATHS.formatter),
				),
			}),
		);
	} catch (error) {
		findings.push(`cannot read repository contract (${error.message})`);
	}
	findings.push(
		...checkCommandReferences(readCommandFiles(root), (path) => {
			const normalized = posix.normalize(path);
			return (
				!(isAbsolute(normalized) || normalized.startsWith("../")) &&
				existsSync(join(root, normalized))
			);
		}),
	);
	if (root === resolve(ROOT)) {
		try {
			findings.push(...checkAcceptanceRoutes(await readAcceptanceRoutes(root)));
		} catch (error) {
			findings.push(
				`cannot read the browser acceptance plan (${error.message})`,
			);
		}
	}
	return findings;
};

/**
 * @param {{path: string, kind: string, source?: string}[]} entries
 * @param {string[]} [repositoryFindings]
 */
export const checkToolLayout = (entries, repositoryFindings = []) => {
	const findings = [...repositoryFindings];
	const tools = readTools(entries, findings);
	const importers = collectImports(tools);
	for (const tool of tools) {
		if (
			tool.role !== "shared" &&
			!tool.hasEntry &&
			(importers.get(tool.path)?.size ?? 0) < 2
		)
			findings.push(
				tool.path +
					" needs a matching entry or two importing tools of its role",
			);
		if (
			!tool.flat &&
			tool.hasEntry &&
			tool.files.length === 1 &&
			tool.files[0].path === `${tool.path}/${tool.subject}.mjs`
		)
			findings.push(`${tool.path} must put its sole entry in ${tool.path}.mjs`);
		checkFiles(tool, findings);
	}
	return {
		code: Number(findings.length > 0),
		lines: [
			...findings.map((finding) => `tool-layout: ${finding}`),
			`tool-layout: ${tools.length} tool and helper folders read, ${findings.length} finding${findings.length === 1 ? "" : "s"}`,
		],
	};
};

if (import.meta.main) {
	const { values } = parseArgs({
		allowPositionals: true,
		options: {
			root: { type: "string", default: ROOT },
			"review-build": { type: "boolean" },
		},
	});
	const root = resolve(values.root);
	const scriptsDirectory = join(root, REPOSITORY_LAYOUT.toolFolder);
	const entries = readTree(scriptsDirectory, scriptsDirectory);
	const { code, lines } = checkToolLayout(
		entries,
		await readRepositoryFindings(root, entries),
	);
	process.stdout.write(`${lines.join("\n")}\n`);
	process.exitCode = code;
}
