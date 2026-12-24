import assert from "node:assert/strict";
import { isAbsolute, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import { parseScript } from "../../../../../shared/syntax/read-program.mjs";
import formatMutationTestEvents from "../../../../../run/mutation-tests/format-mutation-test-events.mjs";
import {
	classifyMutationTestReport,
	measureMutationSource,
	resolveCopiedFile,
	runMutationCheck,
	withMutationWorkspace,
	writeMutationCopy,
} from "../../../../../run/mutation-tests/mutation-tests.mjs";

export const MUTATION_ROOT = "/mutation-values";
export const MODULE_PATH = "src/subject.mjs";
export const TEST_PATH = "tests/subject.test.mjs";
export const TEST_HEAD =
	"import { it } from 'node:test';\nimport assert from 'node:assert/strict';\nimport * as subject from '../src/subject.mjs';\n";

const isUnder = (file, folder) =>
	file === folder || file.startsWith(folder + sep);

const prepareFiles = (sourceFiles) => {
	const members = new Map(Object.entries(sourceFiles));
	const links = new Map();
	const paths = () => [...members.keys(), ...links.keys()];
	const isDirectory = (path) =>
		paths().some((file) => file.startsWith(path + sep));
	const read = (file) => members.get(file);
	const physical = (file) => {
		for (const [link, target] of links) {
			if (isUnder(file, link)) return join(target, relative(link, file));
		}
		return file;
	};
	const list = (path) => [
		...new Set(
			paths()
				.filter((file) => file.startsWith(path + sep))
				.map((file) => relative(path, file).split(sep)[0]),
		),
	];
	const copy = (source, target, { filter }) => {
		for (const [file, text] of members) {
			if (!(isUnder(file, source) && filter(file))) continue;
			members.set(join(target, relative(source, file)), text);
		}
		for (const [link, resolved] of links) {
			if (!(isUnder(link, source) && filter(link))) continue;
			const dest = join(target, relative(source, link));
			links.set(
				dest,
				isAbsolute(resolved) ? resolved : resolve(dirname(dest), resolved),
			);
		}
	};
	const remove = (path) => {
		for (const table of [members, links]) {
			for (const key of table.keys()) if (isUnder(key, path)) table.delete(key);
		}
	};
	return {
		read,
		physical,
		list,
		remove,
		exists: (file) => members.has(file) || links.has(file),
		write: (path, text) => members.set(path, text),
		link: (path, to) => links.set(path, to),
		options: {
			readdirSync: (path) => list(path).map((name) => ({ name })),
			mkdirSync: () => undefined,
			cpSync: copy,
			realpathSync: physical,
			statSync: (path) =>
				isDirectory(path) ? { isDirectory: () => true } : undefined,
			symlinkSync: (to, path) => links.set(path, to),
		},
	};
};

const bindModule = (path, source, files) => {
	const bindings = {};
	const statements = [];
	const exports = [];
	for (const node of parseScript(source, path).body) {
		if (node.type === "ImportDeclaration") {
			const loadedPath = files.physical(
				resolve(dirname(path), node.source.value),
			);
			const imported = bindModule(loadedPath, files.read(loadedPath), files);
			for (const part of node.specifiers)
				bindings[part.local.name] = imported[part.imported.name];
			continue;
		}
		if (node.type === "ExportNamedDeclaration") {
			const declaration = node.declaration;
			statements.push(source.slice(declaration.start, declaration.end));
			if (declaration.type === "VariableDeclaration")
				exports.push(...declaration.declarations.map(({ id }) => id.name));
			else exports.push(declaration.id.name);
		} else statements.push(source.slice(node.start, node.end));
	}
	return runInNewContext(
		statements.join("\n") + "\n({" + exports.join(", ") + "})",
		bindings,
	);
};

const receipt = async ({ events, code, timedOut }) => {
	let output = "";
	for await (const line of formatMutationTestEvents(events)) output += line;
	return classifyMutationTestReport({ code, output, timedOut });
};

const observe = ({ source, test, subjectPath, proofPath, files }) => {
	let subject;
	try {
		subject = bindModule(subjectPath, source, files);
	} catch (error) {
		if (error instanceof SyntaxError || error.cause instanceof SyntaxError)
			return "syntax-invalid";
		throw error;
	}
	const statements = parseScript(test, proofPath)
		.body.filter(({ type }) => type !== "ImportDeclaration")
		.map(({ start, end }) => test.slice(start, end));
	const events = [];
	const it = (title, options, execute = options) => {
		try {
			if (!options.skip) execute();
			events.push({
				type: "test:pass",
				data: {
					name: title,
					entryFile: proofPath,
					details: { type: "test" },
					skip: options.skip,
				},
			});
		} catch (error) {
			events.push({
				type: "test:fail",
				data: {
					details: {
						error: {
							failureType: "testCodeFailure",
							cause: { code: error.code },
						},
					},
				},
			});
		}
	};
	const existsSync = (path) =>
		files.exists(path instanceof URL ? fileURLToPath(path) : path);
	let timedOut = false;
	try {
		runInNewContext(
			statements
				.join("\n")
				.replaceAll(
					"import.meta.url",
					JSON.stringify(pathToFileURL(proofPath).href),
				),
			{ assert, it, subject, existsSync, URL },
			{ timeout: 50 },
		);
	} catch (error) {
		if (error.code !== "ERR_SCRIPT_EXECUTION_TIMEOUT") throw error;
		timedOut = true;
	}
	return receipt({
		events,
		code: Number(events.some(({ type }) => type === "test:fail")),
		timedOut,
	});
};

export const runMutationValues = async ({
	module,
	test,
	extraFiles = {},
	modulePath = MODULE_PATH,
	moduleLink,
	args = [],
	request = [
		moduleLink ? "src/linked-subject.mjs" : modulePath,
		TEST_PATH,
		"--root=" + MUTATION_ROOT,
		...args,
	],
}) => {
	const root = MUTATION_ROOT;
	const work = "/prepared-mutation-copy";
	const sourceFiles = Object.fromEntries(
		Object.entries({ [modulePath]: module, [TEST_PATH]: test, ...extraFiles })
			.filter(([, text]) => text !== undefined)
			.map(([path, text]) => [resolve(root, path), text]),
	);
	const files = prepareFiles(sourceFiles);
	if (moduleLink) files.link(join(root, "src/linked-subject.mjs"), moduleLink);
	const output = [];
	const lines = [];
	const writes = [];
	const writeLine = (line) => {
		lines.push(line);
		output.push(line);
	};
	const writeProblem = (problem) => output.push(problem);
	const status = await runMutationCheck(
		request.map((arg) => (arg.startsWith("--") ? arg : resolve(root, arg))),
		{
			hasFile: files.exists,
			writeProblem,
			runWorkspace: ({ root: requestedRoot, moduleName, testName }) =>
				withMutationWorkspace(
					{
						create: () => work,
						cleanup: files.remove,
						watchSignals: () => () => undefined,
					},
					() => {
						writeMutationCopy(requestedRoot, work, files.options);
						const copied = (name) =>
							resolveCopiedFile(work, name, {
								readRealPath: files.physical,
								isFile: files.exists,
							});
						const subjectPath = copied(moduleName);
						return measureMutationSource(
							{ moduleName, testName, source: files.read(subjectPath) },
							{
								writeLine,
								writeProblem,
								observe: (mutated) => {
									const proofPath = copied(testName);
									if (mutated !== undefined) {
										files.write(subjectPath, mutated);
										writes.push(subjectPath);
									}
									return observe({
										source: files.read(subjectPath),
										test: files.read(proofPath),
										subjectPath,
										proofPath,
										files,
									});
								},
							},
						);
					},
				),
		},
	);

	return {
		root,
		status,
		writes,
		lines,
		last: lines.at(-1),
		survivors: lines.filter((line) => line.includes(": survived: ")),
		output: output.join("\n") + "\n",
		read: (path) => files.read(resolve(root, path)),
		children: files.list(root),
		workExists: files.list(work).length > 0,
	};
};
