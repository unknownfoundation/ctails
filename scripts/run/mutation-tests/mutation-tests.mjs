// Changes a module one way at a time in scratch and lists changes the selected test misses.
// Usage: <module> <test file> [--root=<folder>] [--timeout=<ms>]
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { REPORT_ROOT } from "../../shared/config/report-folders.mjs";
import {
	ASSERTION_FAILED,
	DEFAULT_TIMEOUT_MS,
	EXCLUDED_COPY_NAMES,
	KILLED,
	MUTATION_REPORTER,
	MUTATION_SCRATCH_PREFIX,
	SHOWN_LENGTH,
} from "./settings.mjs";
import {
	constants,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import {
	basename,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
	posix,
} from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { parse } from "acorn";
import { resolveScratchParent } from "../../shared/repository/repository-scratch.mjs";
import { readScriptNodes } from "../../shared/syntax/read-program.mjs";
import { countLineNumber } from "../../shared/delivery/diagnostics.mjs";

const BODY_OPENING = /^\s*\{/;

const REPOSITORY = resolve(
	fileURLToPath(new URL("../../../", import.meta.url)),
);

const REPORTER = fileURLToPath(new URL(MUTATION_REPORTER, import.meta.url));

const USAGE =
	"usage: node scripts/run/mutation-tests/mutation-tests.mjs <module> <test file> [--root=<folder>] [--timeout=<ms>]";

const EXIT_NONE_SURVIVED = 0;

const EXIT_SOME_SURVIVED = 1;

const EXIT_NOTHING_PROVED = 2;

const INTERRUPTED_STATUS = new Map([
	["SIGINT", 130],
	["SIGTERM", 143],
]);

const FLIPPED = {
	"===": "!==",
	"!==": "===",
	"==": "!=",
	"!=": "==",
	"<": ">=",
	">": "<=",
	"<=": ">",
	">=": "<",
};

const COMPARISON =
	/[=]==|!==|==|!=|<=|>=|(?<![<>=-])<(?![<=])|(?<![<>=-])>(?![>=])/g;

const NUMBER =
	/(?<![\w$.])(?:0[xX][\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w$])/g;

const LOGICAL = /&&(?!=)|\|\|(?!=)/g;

const FUNCTION_HEAD = /\bfunction\b\s*\*?\s*[\w$]*\s*\(/g;

const ARROW_BLOCK = /[=]>\s*\{/g;

const METHOD_HEAD =
	/^[ \t]*(?:(?:static|async|get|set)\s+)*\*?\s*([A-Za-z_$][\w$]*)\s*\(/gm;

const NON_METHOD_KEYWORDS = new Set([
	"if",
	"for",
	"while",
	"switch",
	"catch",
	"with",
	"function",
	"return",
	"typeof",
	"await",
	"new",
	"throw",
	"delete",
	"void",
	"yield",
	"super",
]);

const NON_STATEMENT_KEYWORDS = new Set([
	"const",
	"let",
	"var",
	"function",
	"class",
	"return",
	"if",
	"else",
	"for",
	"while",
	"do",
	"switch",
	"case",
	"default",
	"try",
	"catch",
	"finally",
	"throw",
	"break",
	"continue",
	"import",
	"export",
	"async",
	"static",
	"get",
	"set",
]);

const STATEMENT_START = /^(?:[A-Za-z_$]|\+\+|--)/;

const FIRST_WORD = /^[A-Za-z_$][\w$]*/;

const AFTER_STATEMENT = /[;{}):]$/;

const EMPTY_COUNTS = {
	killed: 0,
	survived: 0,
	"syntax-invalid": 0,
	unobserved: 0,
	"timed out": 0,
	"test error": 0,
};

const mutationCopyFiles = {
	cpSync,
	mkdirSync,
	readdirSync,
	realpathSync,
	statSync,
	symlinkSync,
};

const writeMutationInputProblem = (
	message,
	writeProblem = writeProblemLine,
) => {
	writeProblem(`mutate: ${message}`);

	return EXIT_NOTHING_PROVED;
};

const parseMutationSource = (source, file) => {
	const comments = [];
	const options = {
		ecmaVersion: "latest",
		sourceType: file.endsWith(".cjs") ? "script" : "module",
		allowReturnOutsideFunction: true,
		onComment: comments,
	};
	let program;

	try {
		program = parse(source, options);
	} catch (error) {
		if (!file.endsWith(".js")) throw error;
		comments.length = 0;
		program = parse(source, { ...options, sourceType: "script" });
	}

	return { program, comments };
};

const readMutationSyntax = (source, file) => {
	const { program, comments } = parseMutationSource(source, file);

	const blankedCharacters = source.split("");
	const writeBlankSourceRange = (from, to) => {
		for (let at = from; at < to; at++)
			if (blankedCharacters[at] !== "\n") blankedCharacters[at] = " ";
	};

	for (const { start, end } of comments) writeBlankSourceRange(start, end);

	const statements = new Map();
	const functionBlocks = new Set();

	for (const { node } of readScriptNodes(program, undefined)) {
		if (node.type === "TemplateLiteral")
			writeBlankSourceRange(node.start + 1, node.end - 1);
		if (node.type === "Literal") {
			if (typeof node.value === "string")
				writeBlankSourceRange(node.start + 1, node.end - 1);
			else if (node.regex) writeBlankSourceRange(node.start, node.end);
		}
		if (node.type === "ExpressionStatement")
			statements.set(node.start, node.end);
		if (
			[
				"ArrowFunctionExpression",
				"FunctionDeclaration",
				"FunctionExpression",
			].includes(node.type) &&
			node.body.type === "BlockStatement"
		)
			functionBlocks.add(node.body.start + 1);
	}

	return { blanked: blankedCharacters.join(""), statements, functionBlocks };
};

const findClosingParenthesis = (text, open) => {
	let depth = 0;

	for (let i = open; i < text.length; i++) {
		if (text[i] === "(") depth++;
		if (text[i] === ")" && --depth === 0) return i;
	}

	return -1;
};

const findBlockAfterParameters = (text, open) => {
	const close = findClosingParenthesis(text, open);

	if (close === -1) return -1;

	const after = BODY_OPENING.exec(text.slice(close + 1));

	return after ? close + 1 + after[0].length : -1;
};

const findFunctionBodyOffsets = (blanked) => {
	const bodyOffsets = [];

	for (const match of blanked.matchAll(FUNCTION_HEAD))
		bodyOffsets.push(
			findBlockAfterParameters(blanked, match.index + match[0].length - 1),
		);
	for (const match of blanked.matchAll(ARROW_BLOCK))
		bodyOffsets.push(match.index + match[0].length);
	for (const match of blanked.matchAll(METHOD_HEAD)) {
		if (!NON_METHOD_KEYWORDS.has(match[1]))
			bodyOffsets.push(
				findBlockAfterParameters(blanked, match.index + match[0].length - 1),
			);
	}

	return [...new Set(bodyOffsets.filter((index) => index !== -1))];
};

const isSingleStatement = (trimmed, { depthBefore, balance, previousLine }) => {
	const word = (FIRST_WORD.exec(trimmed) ?? [""])[0];
	const single =
		trimmed.endsWith(";") && trimmed.indexOf(";") === trimmed.length - 1;
	const afterStatement =
		previousLine === "" || AFTER_STATEMENT.test(previousLine);

	return (
		depthBefore === 0 &&
		single &&
		balance === 0 &&
		afterStatement &&
		STATEMENT_START.test(trimmed) &&
		!NON_STATEMENT_KEYWORDS.has(word)
	);
};

const findStatementSpans = (blanked) => {
	const spans = [];
	let offset = 0;
	let depth = 0;
	let previousLine = "";

	for (const line of blanked.split("\n")) {
		const trimmed = line.trim();
		const depthBefore = depth;
		let balance = 0;
		for (const character of trimmed) {
			if ("([{".includes(character)) balance++;
			if (")]}".includes(character)) balance--;
			if ("([".includes(character)) depth++;
			if (")]".includes(character)) depth--;
		}
		if (trimmed) {
			if (isSingleStatement(trimmed, { depthBefore, balance, previousLine })) {
				const start = offset + line.indexOf(trimmed);
				spans.push({ start, end: start + trimmed.length });
			}
			previousLine = trimmed;
		}
		offset += line.length + 1;
	}

	return spans;
};

const formatSourcePreview = (text) => {
	const line = text.replace(/\s+/g, " ").trim();

	return line.length > SHOWN_LENGTH ? `${line.slice(0, SHOWN_LENGTH)}…` : line;
};

const listMutations = (source, file) => {
	const { blanked, statements, functionBlocks } = readMutationSyntax(
		source,
		file,
	);
	const foundMutations = [];
	const writeMutation = (
		operator,
		{ start, end, replacement, before, after },
	) => {
		foundMutations.push({
			operator,
			start,
			end,
			replacement,
			line: countLineNumber(source, start),
			before: formatSourcePreview(before),
			after: formatSourcePreview(after),
		});
	};

	for (const match of blanked.matchAll(COMPARISON))
		writeMutation("flip comparison", {
			start: match.index,
			end: match.index + match[0].length,
			replacement: FLIPPED[match[0]],
			before: match[0],
			after: FLIPPED[match[0]],
		});
	for (const match of blanked.matchAll(NUMBER)) {
		const shifted = String(Number(match[0].replace(/_/g, "")) + 1);
		writeMutation("shift number", {
			start: match.index,
			end: match.index + match[0].length,
			replacement: shifted,
			before: match[0],
			after: shifted,
		});
	}
	for (const match of blanked.matchAll(LOGICAL)) {
		const swapped = match[0] === "&&" ? "||" : "&&";
		writeMutation("swap and/or", {
			start: match.index,
			end: match.index + match[0].length,
			replacement: swapped,
			before: match[0],
			after: swapped,
		});
	}
	for (const span of findStatementSpans(blanked)) {
		if (statements.get(span.start) !== span.end) continue;
		writeMutation("drop statement", {
			start: span.start,
			end: span.end,
			replacement: ";",
			before: source.slice(span.start, span.end),
			after: ";",
		});
	}
	for (const at of findFunctionBodyOffsets(blanked)) {
		if (functionBlocks.has(at))
			writeMutation("return early", {
				start: at,
				end: at,
				replacement: " return;",
				before: "{",
				after: "{ return;",
			});
	}

	return foundMutations.sort(
		(left, right) =>
			left.start - right.start || (left.operator < right.operator ? -1 : 1),
	);
};

const parseArguments = (argv) => {
	const positionalArguments = argv.filter(
		(argument) => !argument.startsWith("--"),
	);
	const readCommandFlag = (name) =>
		argv
			.find((argument) => argument.startsWith(`--${name}=`))
			?.slice(`--${name}=`.length);
	const timeout =
		readCommandFlag("timeout") === undefined
			? DEFAULT_TIMEOUT_MS
			: Number(readCommandFlag("timeout"));
	const root =
		readCommandFlag("root") === undefined
			? REPOSITORY
			: resolve(readCommandFlag("root"));

	return { positionalArguments, root, timeout };
};

// A nested run must report to its parent, so clear the parent’s reporter marker.
const buildRunnerEnvironment = () => {
	const { NODE_TEST_CONTEXT: _parentReporter, ...environment } = process.env;

	return environment;
};

const isInside = (root, path) => {
	const fromRoot = relative(root, path);

	return Boolean(
		fromRoot &&
			fromRoot !== ".." &&
			!fromRoot.startsWith(`..${sep}`) &&
			!isAbsolute(fromRoot),
	);
};

const isRegularFile = (path) => statSync(path).isFile();

const writeCount = (mutations, counts, writeLine) => {
	const {
		killed,
		survived,
		"syntax-invalid": syntaxInvalid,
		unobserved,
		"timed out": timedOut,
		"test error": errors,
	} = counts;

	if (syntaxInvalid || unobserved)
		writeLine(
			`mutate evidence: ${syntaxInvalid} syntax-invalid, ${unobserved} unobserved`,
		);
	writeLine(
		`mutate: ${mutations} mutations, ${killed} killed, ${survived} survived, ${syntaxInvalid + unobserved} invalid, ${timedOut} timed out, ${errors} test errors`,
	);
};

const measureMutationOutcomes = async (mutations, context) => {
	const { moduleName, source, observe, writeLine } = context;
	const counts = { ...EMPTY_COUNTS };
	const modulePosix = moduleName.split(sep).join(posix.sep);

	for (const mutation of mutations) {
		const mutated =
			source.slice(0, mutation.start) +
			mutation.replacement +
			source.slice(mutation.end);
		const outcome = await observe(mutated);
		counts[outcome]++;
		if (outcome !== KILLED) {
			writeLine(
				`mutate: ${modulePosix}:${mutation.line}: ${outcome === "syntax-invalid" || outcome === "unobserved" ? "invalid" : outcome}: ${mutation.operator}: ${mutation.before} → ${mutation.after}`,
			);
		}
	}

	return counts;
};

const watchMutationSignals = (notify) => {
	const handlers = new Map(
		[...INTERRUPTED_STATUS.keys()].map((signal) => [
			signal,
			() => notify(signal),
		]),
	);
	for (const [signal, handler] of handlers) process.on(signal, handler);
	return () => {
		for (const [signal, handler] of handlers) process.off(signal, handler);
	};
};

export const classifyMutationTestReport = ({ code, output, timedOut }) => {
	if (timedOut) return "timed out";
	if (code === 0)
		return output.trim() === "tests ran" ? "survived" : "unobserved";
	if (code === 1 && output.trim() === ASSERTION_FAILED) return KILLED;
	return "test error";
};

const readTestOutcome = (testFile, { timeout, signal }) => {
	signal.throwIfAborted();
	return new Promise((finishTest, reject) => {
		const hasProcessGroup = process.platform !== "win32";
		const child = spawn(
			process.execPath,
			["--test", `--test-reporter=${REPORTER}`, testFile],
			{
				detached: hasProcessGroup,
				stdio: ["ignore", "pipe", "ignore"],
				env: buildRunnerEnvironment(),
			},
		);
		let output = "";
		let hasExceededTimeLimit = false;

		child.stdout.setEncoding("utf8").on("data", (chunk) => {
			output += chunk;
		});

		const stopChild = () => {
			try {
				// Stopping the parent runner does not stop a looping grandchild.
				if (hasProcessGroup) process.kill(-child.pid, "SIGKILL");
				else child.kill("SIGKILL");
			} catch (error) {
				if (error.code !== "ESRCH") reject(error);
			}
		};
		const timer = setTimeout(() => {
			hasExceededTimeLimit = true;
			stopChild();
		}, timeout);
		signal.addEventListener("abort", stopChild, { once: true });

		const releaseChild = () => {
			clearTimeout(timer);
			signal.removeEventListener("abort", stopChild);
		};

		child.once("error", (error) => {
			releaseChild();
			reject(error);
		});
		child.once("close", (code) => {
			releaseChild();
			if (signal.aborted) reject(signal.reason);
			else
				finishTest(
					classifyMutationTestReport({
						code,
						output,
						timedOut: hasExceededTimeLimit,
					}),
				);
		});
	});
};

export const resolveCopiedFile = (
	work,
	path,
	{ readRealPath = realpathSync, isFile = isRegularFile } = {},
) => {
	const target = readRealPath(join(work, path));

	if (!isInside(work, target))
		throw new Error(`${path} resolves outside the scratch tree`);
	if (!isFile(target))
		throw new Error(`${path} is not a file in the scratch tree`);

	return target;
};

const readMutationOutcome = async (
	mutatedSource,
	{ work, moduleName, testCopy, timeout, signal },
) => {
	signal.throwIfAborted();
	const moduleCopy = resolveCopiedFile(work, moduleName);

	writeFileSync(moduleCopy, mutatedSource, {
		// biome-ignore lint/suspicious/noBitwiseOperators: Combine the filesystem flags so writing refuses symbolic links.
		flag: constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW,
	});

	const syntax = spawnSync(process.execPath, ["--check", moduleCopy], {
		stdio: "ignore",
	});

	if (syntax.error || syntax.signal)
		throw new Error(syntax.error?.message ?? syntax.signal);

	return syntax.status === 0
		? await readTestOutcome(testCopy, { timeout, signal })
		: "syntax-invalid";
};

export const writeMutationCopy = (root, work, files = mutationCopyFiles) => {
	const reports = join(root, REPORT_ROOT);
	const shouldCopy = (path) =>
		path !== reports && !EXCLUDED_COPY_NAMES.has(basename(path));
	const copyOptions = {
		recursive: true,
		verbatimSymlinks: true,
		filter: shouldCopy,
	};
	const writeContents = (originalFolder, destination) => {
		for (const entry of files.readdirSync(originalFolder, {
			withFileTypes: true,
		})) {
			const path = join(originalFolder, entry.name);
			if (!copyOptions.filter(path) || path === work) continue;
			const target = join(destination, entry.name);
			if (isInside(path, work)) {
				files.mkdirSync(target);
				writeContents(path, target);
			} else files.cpSync(path, target, copyOptions);
		}
	};

	writeContents(root, work);
	const dependencies = join(root, "node_modules");
	if (files.statSync(dependencies, { throwIfNoEntry: false })?.isDirectory())
		files.symlinkSync(
			files.realpathSync(dependencies),
			join(work, "node_modules"),
			"junction",
		);
};

export const withMutationWorkspace = async (
	{ create, cleanup, watchSignals },
	observe,
) => {
	const interrupt = new AbortController();
	const { signal } = interrupt;
	const unwatch = watchSignals((name) => interrupt.abort(name));
	let work;

	try {
		signal.throwIfAborted();
		work = create();
		signal.throwIfAborted();
		const status = await observe(work, signal);
		return INTERRUPTED_STATUS.get(signal.reason) ?? status;
	} catch (error) {
		if (!signal.aborted) throw error;
		return INTERRUPTED_STATUS.get(signal.reason);
	} finally {
		try {
			if (work !== undefined) cleanup(work);
		} finally {
			unwatch();
		}
	}
};

export const measureMutationSource = async (
	{ moduleName, testName, source },
	{ observe, writeLine = writeOutputLine, writeProblem = writeProblemLine },
) => {
	const mutations = listMutations(source, moduleName);
	if (!mutations.length) {
		writeCount(0, EMPTY_COUNTS, writeLine);

		return writeMutationInputProblem(
			`${moduleName} holds nothing to mutate`,
			writeProblem,
		);
	}
	const baseline = await observe();
	if (baseline !== "survived")
		return writeMutationInputProblem(
			`${testName} fails on the module as it stands (${baseline === KILLED ? ASSERTION_FAILED : baseline}); a mutation proves nothing until it passes`,
			writeProblem,
		);
	const counts = await measureMutationOutcomes(mutations, {
		moduleName,
		source,
		observe,
		writeLine,
	});
	writeCount(mutations.length, counts, writeLine);
	if (counts.survived) return EXIT_SOME_SURVIVED;
	if (
		!counts.killed ||
		counts.unobserved ||
		counts["timed out"] ||
		counts["test error"]
	)
		return EXIT_NOTHING_PROVED;

	return EXIT_NONE_SURVIVED;
};

const runPhysicalWorkspace = ({ root, moduleName, testName, timeout }) =>
	withMutationWorkspace(
		{
			create: () =>
				mkdtempSync(
					join(
						resolveScratchParent(REPOSITORY, REPOSITORY_SCRATCH),
						MUTATION_SCRATCH_PREFIX,
					),
				),
			cleanup: (work) => rmSync(work, { recursive: true, force: true }),
			watchSignals: watchMutationSignals,
		},
		(work, signal) => {
			const physical = realpathSync(work);
			writeMutationCopy(root, physical);
			const source = readFileSync(
				resolveCopiedFile(physical, moduleName),
				"utf8",
			);
			let testCopy;
			const readTest = () => {
				testCopy ??= resolveCopiedFile(physical, testName);
				return testCopy;
			};

			return measureMutationSource(
				{ moduleName, testName, source },
				{
					observe: (mutated) =>
						mutated === undefined
							? readTestOutcome(readTest(), { timeout, signal })
							: readMutationOutcome(mutated, {
									work: physical,
									moduleName,
									testCopy: readTest(),
									timeout,
									signal,
								}),
				},
			);
		},
	);

export const runMutationCheck = async (
	args,
	{
		hasFile = existsSync,
		runWorkspace = runPhysicalWorkspace,
		writeProblem = writeProblemLine,
	} = {},
) => {
	const { positionalArguments, root, timeout } = parseArguments(args);

	if (
		positionalArguments.length !== 2 ||
		!Number.isInteger(timeout) ||
		timeout <= 0
	)
		return writeMutationInputProblem(USAGE, writeProblem);

	const [modulePath, testPath] = positionalArguments.map((path) =>
		resolve(path),
	);

	for (const path of [modulePath, testPath]) {
		if (!hasFile(path))
			return writeMutationInputProblem(`no file ${path}`, writeProblem);
		if (!isInside(root, path))
			return writeMutationInputProblem(
				`${path} lies outside the root ${root}`,
				writeProblem,
			);
	}

	const moduleName = relative(root, modulePath);
	const testName = relative(root, testPath);
	try {
		return await runWorkspace({ root, moduleName, testName, timeout });
	} catch (error) {
		return writeMutationInputProblem(error.message, writeProblem);
	}
};

if (import.meta.main) {
	process.exitCode = await runMutationCheck(process.argv.slice(2));
}
