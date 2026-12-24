// Test file writes belong to a fixture, and system temporary locations cannot own it.
import { isAbsolute } from "node:path";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../shared/syntax/read-program.mjs";

const SHELL_EXECUTION_METHOD = /^exec(?:Sync)?$/;

const SHELL_REPOSITORY_CREATION =
	/^\s*git(?:\s+(?:-C|-c)\s+\S+)*\s+(?:init|clone)\b/;

const DIRECT_EXECUTION_METHOD = /^(?:spawn|execFile)(?:Sync)?$/;

const GIT_PROGRAM = /(?:^|\/)git$/;

const SYNC_METHOD_SUFFIX = /Sync$/;

const PARENT_DIRECTORY_PREFIX = /^\.\.(?:\/|$)/;

const TEMPORARY_DIRECTORY_METHOD = /^mkdtemp(?:Sync)?$/;

const OPERATION_MODULES = new Map([
	["node:fs", "fs"],
	["node:fs/promises", "fs"],
	["fs", "fs"],
	["fs/promises", "fs"],
	["node:os", "os"],
	["os", "os"],
	["node:child_process", "child"],
	["child_process", "child"],
]);

const GIT_OPERAND_OPTIONS = new Set(["-C", "-c", "--git-dir", "--work-tree"]);

const GIT_CREATION = new Set(["init", "clone"]);

const DIRECT_WRITES = new Set([
	"appendFile",
	"chmod",
	"chown",
	"mkdir",
	"mkdtemp",
	"rm",
	"rmdir",
	"truncate",
	"unlink",
	"utimes",
	"writeFile",
	"createWriteStream",
]);

const DESTINATION_WRITES = new Set(["copyFile", "cp", "link", "symlink"]);

const PATH_BUILDERS = new Set(["join", "resolve", "normalize", "URL"]);

const TEMPORARY_VARIABLES = new Set(["TMPDIR", "TMP", "TEMP"]);

const SYSTEM_TEMPORARY = /^(?:\/(?:private\/)?(?:tmp|var\/tmp))(?:\/|$)/;

const readTestBindings = (program) => {
	const members = new Map();
	const namespaces = new Map();

	for (const node of program.body) {
		if (node.type !== "ImportDeclaration") continue;
		const kind = OPERATION_MODULES.get(node.source.value);
		for (const member of node.specifiers) {
			if (member.type !== "ImportSpecifier") {
				if (kind) namespaces.set(member.local.name, kind);
				continue;
			}
			const name = member.imported.name;
			if (kind) members.set(member.local.name, { kind, name });
			else if (name === "runFixtureGit")
				members.set(member.local.name, { kind: "fixture", name });
		}
	}

	return { members, namespaces };
};

const readGitSubcommand = (argumentsNode) => {
	if (argumentsNode?.type !== "ArrayExpression") return;

	for (let index = 0; index < argumentsNode.elements.length; index++) {
		const argument = readString(argumentsNode.elements[index]);
		if (!argument) continue;
		if (GIT_OPERAND_OPTIONS.has(argument)) index++;
		else if (!argument.startsWith("-")) return argument;
	}
};

const isGitCreation = (operation, args) => {
	if (operation?.kind === "fixture")
		return GIT_CREATION.has(readString(args[1]));
	if (operation?.kind !== "child") return false;

	const command = readString(args[0]);

	if (!command) return false;
	if (SHELL_EXECUTION_METHOD.test(operation.name))
		return SHELL_REPOSITORY_CREATION.test(command);
	if (
		!(DIRECT_EXECUTION_METHOD.test(operation.name) && GIT_PROGRAM.test(command))
	)
		return false;

	return GIT_CREATION.has(readGitSubcommand(args[1]));
};

const readTestOperation = (callee, bindings) => {
	if (callee.type === "Identifier") return bindings.members.get(callee.name);

	if (callee.type !== "MemberExpression") return;

	const receiver = callee.object;
	const name = readMemberName(callee);
	let kind;
	if (receiver.type === "Identifier") {
		kind = bindings.namespaces.get(receiver.name);
	} else {
		if (readMemberName(receiver) === "promises") {
			kind = bindings.namespaces.get(receiver.object.name);
		} else {
			kind = undefined;
		}
	}

	return kind ? { kind, name } : undefined;
};

const readWriteOperands = (name, args) => {
	const operation = name?.replace(SYNC_METHOD_SUFFIX, "");

	if (DIRECT_WRITES.has(operation)) return args.slice(0, 1);
	if (DESTINATION_WRITES.has(operation)) return args.slice(1, 2);
	if (operation === "rename") return args.slice(0, 2);

	return [];
};

const isSystemTemporaryPath = (node, bindings) => {
	const phrase = readString(node);

	if (phrase !== undefined) return SYSTEM_TEMPORARY.test(phrase);
	if (node?.type === "MemberExpression")
		return (
			TEMPORARY_VARIABLES.has(readMemberName(node)) &&
			readMemberName(node.object) === "env" &&
			node.object.object.name === "process"
		);
	if (node?.type !== "CallExpression") return false;

	const operation = readTestOperation(node.callee, bindings);

	if (operation?.kind === "os" && operation.name === "tmpdir") return true;

	return (
		PATH_BUILDERS.has(node.callee.name ?? readMemberName(node.callee)) &&
		node.arguments.some((argument) => isSystemTemporaryPath(argument, bindings))
	);
};

const isSourceAddress = (node) => {
	return (
		node?.type === "MemberExpression" &&
		(node.object.type === "MetaProperty" || node.object.name === "process")
	);
};

const isOutsideScratch = (node, pathFragment = false) => {
	const text = readString(node);

	if (text !== undefined)
		return (
			!pathFragment || isAbsolute(text) || PARENT_DIRECTORY_PREFIX.test(text)
		);
	if (node?.name === "ROOT" || isSourceAddress(node)) return true;
	if (node?.type === "TemplateLiteral") {
		const start = node.quasis[0].value.cooked;

		return Boolean(
			(start && (isAbsolute(start) || PARENT_DIRECTORY_PREFIX.test(start))) ||
				node.expressions.some(isSourceAddress),
		);
	}
	if (node?.type !== "CallExpression" && node?.type !== "NewExpression")
		return false;
	if (isSourceAddress(node.callee)) return true;

	const method = node.callee.name ?? readMemberName(node.callee);

	if (method === "fileURLToPath") return node.arguments.some(isSourceAddress);
	if (!PATH_BUILDERS.has(method)) return false;

	const [first] = node.arguments;

	if (method === "URL")
		return (
			node.arguments.some(isSourceAddress) || isOutsideScratch(first, true)
		);

	return (
		first?.name === "ROOT" ||
		node.arguments.some(
			(argument) =>
				argument.type === "CallExpression" && isSourceAddress(argument.callee),
		) ||
		node.arguments.every((argument) => readString(argument) !== undefined) ||
		node.arguments.some((argument) => isOutsideScratch(argument, true))
	);
};

const readWriteFinding = (operation, args, { bindings, isTest }) => {
	if (operation?.kind !== "fs") return;
	if (
		TEMPORARY_DIRECTORY_METHOD.test(operation.name) &&
		isSystemTemporaryPath(args[0], bindings)
	)
		return "allocate tool scratch through the repository scratch resolver";
	if (
		isTest &&
		readWriteOperands(operation.name, args).some((operand) =>
			isOutsideScratch(operand),
		)
	)
		return "a test write needs a destination supplied by its scratch fixture";
};

export const checkTestScratch = (
	file,
	source,
	{ isTest = true, checkGit = false } = {},
) => {
	const program = parseScript(source, file);
	const bindings = readTestBindings(program);
	const findings = new Map();

	for (const { node } of readScriptNodes(program)) {
		const line = node.loc.start.line;
		const phrase = readString(node);
		if (isTest && phrase !== undefined && SYSTEM_TEMPORARY.test(phrase))
			findings.set(
				line,
				"use ignored repository scratch instead of the system temporary folder",
			);
		if (node.type !== "CallExpression") continue;
		const operation = readTestOperation(node.callee, bindings);
		if (checkGit && isGitCreation(operation, node.arguments))
			findings.set(
				line,
				"create Git repositories through the shared test fixture",
			);
		if (isTest && operation?.kind === "os" && operation.name === "tmpdir")
			findings.set(
				line,
				"use ignored repository scratch instead of the system temporary folder",
			);
		const writeFinding = readWriteFinding(operation, node.arguments, {
			bindings,
			isTest,
		});

		if (writeFinding && !findings.has(line)) findings.set(line, writeFinding);
	}

	return [...findings].map(([line, reason]) => `${file}:${line}: ${reason}`);
};
