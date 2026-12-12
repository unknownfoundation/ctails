// The mutation script: shows which rules of a module no test holds. Each mutation of the module is made in a copy of
// the repository, the test file is run on it, and a mutation the test file passes on is a survivor, printed with its
// module, its line and its operator. A survivor is a map, never a target: it ends as a test of a claim the rule makes,
// as equivalent with its reason, as a defect or as a question.
//
// The mutations: flip a comparison (=== !==, == !=, < >=, > <=, <= >, >= <), shift a number by one, drop a statement (a
// line that is one expression statement), swap && and ||, return early (a `return;` at the top of each function's
// block). Read from the source with its comments, strings, templates and regular expressions blanked; blind to what is
// inside a template's ${…}, to a regular expression after `)` or `}`, to binary and octal numbers, and to a statement
// that spans several lines. A variant that does not parse is counted without running the test.
//
// Exit code: 0 all runnable variants killed; 1 a survivor; 2 an inconclusive run without a survivor.
// Only assertion failures kill mutants. Timeouts (--timeout in milliseconds) and test errors are inconclusive.
// A baseline without executed tests is refused; a variant without executed tests is invalid.
//
//   node scripts/test/mutate.mjs <module> <test file> [--root=<folder>] [--timeout=<ms>]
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
	writeFileSync,
} from "node:fs";
import {
	basename,
	dirname,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
	posix,
} from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { resolveScratchParent } from "../build/places.mjs";

const REPOSITORY = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = fileURLToPath(import.meta.url);
const USAGE =
	"usage: node scripts/test/mutate.mjs <module> <test file> [--root=<folder>] [--timeout=<ms>]";
const EXIT_NONE_SURVIVED = 0;
const EXIT_SOME_SURVIVED = 1;
const EXIT_NOTHING_PROVED = 2;
const DEFAULT_TIMEOUT_MS = 30000;
const SHOWN_LENGTH = 60;
const NOT_COPIED = new Set([".git", "node_modules", "dist", ".tmp"]);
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
	/===|!==|==|!=|<=|>=|(?<![<>=-])<(?![<=])|(?<![<>=-])>(?![>=])/g;
const NUMBER =
	/(?<![\w$.])(?:0[xX][\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w$])/g;
const LOGICAL = /&&(?!=)|\|\|(?!=)/g;
const FUNCTION_HEAD = /\bfunction\b\s*\*?\s*[\w$]*\s*\(/g;
const ARROW_BLOCK = /=>\s*\{/g;
const METHOD_HEAD =
	/^[ \t]*(?:(?:static|async|get|set)\s+)*\*?\s*([A-Za-z_$][\w$]*)\s*\(/gm;
const NOT_A_METHOD = new Set([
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
const NOT_A_STATEMENT = new Set([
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
const REGEX_AFTER_WORD = new Set([
	"return",
	"typeof",
	"case",
	"in",
	"of",
	"delete",
	"void",
	"throw",
	"new",
	"else",
	"do",
	"yield",
	"await",
]);
const REGEX_AFTER_CHARACTER = /^[(,=:[!&|?{};+\-*%<>~^]$/;
const STATEMENT_START = /^(?:[A-Za-z_$]|\+\+|--)/;
const FIRST_WORD = /^[A-Za-z_$][\w$]*/;
const AFTER_STATEMENT = /[;{}):]$/;

function refuse(message) {
	console.error(`mutate: ${message}`);
	return EXIT_NOTHING_PROVED;
}

// the index after the quoted text that opens at `start`: a quote ends at its pair or at the line's end
function quotedEnd(text, start) {
	const quote = text[start];
	let i = start + 1;
	while (i < text.length && text[i] !== quote && text[i] !== "\n")
		i += text[i] === "\\" ? 2 : 1;
	return Math.min(i + 1, text.length);
}

// the index after the template that opens at `start`, and the index after the `${…}` that opens at `start`
function templateEnd(text, start) {
	let i = start + 1;
	while (i < text.length) {
		if (text[i] === "\\") i += 2;
		else if (text[i] === "`") return i + 1;
		else if (text[i] === "$" && text[i + 1] === "{")
			i = expressionEnd(text, i + 2);
		else i++;
	}
	return text.length;
}

function expressionEnd(text, start) {
	let depth = 1;
	let i = start;
	while (i < text.length && depth) {
		if (text[i] === "`") i = templateEnd(text, i);
		else if (text[i] === '"' || text[i] === "'") i = quotedEnd(text, i);
		else {
			if (text[i] === "{") depth++;
			if (text[i] === "}") depth--;
			i++;
		}
	}
	return i;
}

// the index after the regular expression and its flags that open at `start`, or -1 where the line ends first
function regexEnd(text, start) {
	let i = start + 1;
	let inClass = false;
	while (i < text.length && text[i] !== "\n") {
		if (text[i] === "\\") i++;
		else if (text[i] === "[") inClass = true;
		else if (text[i] === "]") inClass = false;
		else if (text[i] === "/" && !inClass) {
			i++;
			while (/[a-z]/i.test(text[i] ?? "")) i++;
			return i;
		}
		i++;
	}
	return -1;
}

// the source with every comment, the inside of every string and template and every regular expression turned to
// spaces, newlines kept, so an index of the result is an index of the source
function blank(source) {
	const out = source.split("");
	const wipe = (from, to) => {
		for (let k = from; k < to; k++) if (out[k] !== "\n") out[k] = " ";
	};
	let i = 0;
	let previous = "";
	while (i < source.length) {
		const character = source[i];
		if (character === "/" && source[i + 1] === "/") {
			const end = source.indexOf("\n", i);
			const stop = end === -1 ? source.length : end;
			wipe(i, stop);
			i = stop;
		} else if (character === "/" && source[i + 1] === "*") {
			const close = source.indexOf("*/", i + 2);
			const stop = close === -1 ? source.length : close + 2;
			wipe(i, stop);
			i = stop;
		} else if (character === '"' || character === "'" || character === "`") {
			const stop =
				character === "`" ? templateEnd(source, i) : quotedEnd(source, i);
			wipe(i + 1, stop - 1);
			previous = "value";
			i = stop;
		} else if (
			character === "/" &&
			(previous === "" ||
				REGEX_AFTER_CHARACTER.test(previous) ||
				REGEX_AFTER_WORD.has(previous)) &&
			regexEnd(source, i) !== -1
		) {
			const stop = regexEnd(source, i);
			wipe(i, stop);
			previous = "value";
			i = stop;
		} else if (/[A-Za-z_$]/.test(character)) {
			const word = FIRST_WORD.exec(source.slice(i))[0];
			previous = word;
			i += word.length;
		} else if (/\d/.test(character)) {
			previous = "value";
			i += /^[\w.]+/.exec(source.slice(i))[0].length;
		} else {
			if (!/\s/.test(character)) previous = character;
			i++;
		}
	}
	return out.join("");
}

// the index of the `)` that closes the `(` at `open`, or -1
function closingParenthesis(text, open) {
	let depth = 0;
	for (let i = open; i < text.length; i++) {
		if (text[i] === "(") depth++;
		if (text[i] === ")" && --depth === 0) return i;
	}
	return -1;
}

// the index just after the `{` of a function's block, after its parameter list that opens at `open`; -1 where no block follows
function blockAfterParameters(text, open) {
	const close = closingParenthesis(text, open);
	if (close === -1) return -1;
	const after = /^\s*\{/.exec(text.slice(close + 1));
	return after ? close + 1 + after[0].length : -1;
}

function functionBodies(blanked) {
	const at = [];
	for (const match of blanked.matchAll(FUNCTION_HEAD))
		at.push(blockAfterParameters(blanked, match.index + match[0].length - 1));
	for (const match of blanked.matchAll(ARROW_BLOCK))
		at.push(match.index + match[0].length);
	for (const match of blanked.matchAll(METHOD_HEAD)) {
		if (!NOT_A_METHOD.has(match[1]))
			at.push(blockAfterParameters(blanked, match.index + match[0].length - 1));
	}
	return [...new Set(at.filter((index) => index !== -1))];
}

// the spans of the lines that are one expression statement: not a declaration or a control word, one `;` at the end,
// brackets closed within the line, at no open bracket, and after a line that ends a statement or opens a block
function statementSpans(blanked) {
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
			const word = (FIRST_WORD.exec(trimmed) ?? [""])[0];
			const single =
				trimmed.endsWith(";") && trimmed.indexOf(";") === trimmed.length - 1;
			const afterStatement =
				previousLine === "" || AFTER_STATEMENT.test(previousLine);
			if (
				depthBefore === 0 &&
				single &&
				balance === 0 &&
				afterStatement &&
				STATEMENT_START.test(trimmed) &&
				!NOT_A_STATEMENT.has(word)
			) {
				const start = offset + line.indexOf(trimmed);
				spans.push({ start, end: start + trimmed.length });
			}
			previousLine = trimmed;
		}
		offset += line.length + 1;
	}
	return spans;
}

const lineOf = (source, index) => source.slice(0, index).split("\n").length;
const shown = (text) => {
	const line = text.replace(/\s+/g, " ").trim();
	return line.length > SHOWN_LENGTH ? `${line.slice(0, SHOWN_LENGTH)}…` : line;
};

// every mutation of a source, in the order of its place
function mutationsOf(source) {
	const blanked = blank(source);
	const found = [];
	const add = (operator, start, end, replacement, before, after) => {
		found.push({
			operator,
			start,
			end,
			replacement,
			line: lineOf(source, start),
			before: shown(before),
			after: shown(after),
		});
	};
	for (const match of blanked.matchAll(COMPARISON))
		add(
			"flip comparison",
			match.index,
			match.index + match[0].length,
			FLIPPED[match[0]],
			match[0],
			FLIPPED[match[0]],
		);
	for (const match of blanked.matchAll(NUMBER)) {
		const shifted = String(Number(match[0].replace(/_/g, "")) + 1);
		add(
			"shift number",
			match.index,
			match.index + match[0].length,
			shifted,
			match[0],
			shifted,
		);
	}
	for (const match of blanked.matchAll(LOGICAL)) {
		const swapped = match[0] === "&&" ? "||" : "&&";
		add(
			"swap and/or",
			match.index,
			match.index + match[0].length,
			swapped,
			match[0],
			swapped,
		);
	}
	for (const span of statementSpans(blanked))
		add(
			"drop statement",
			span.start,
			span.end,
			";",
			source.slice(span.start, span.end),
			";",
		);
	for (const at of functionBodies(blanked))
		add("return early", at, at, " return;", "{", "{ return;");
	return found.sort(
		(a, b) => a.start - b.start || (a.operator < b.operator ? -1 : 1),
	);
}

function parseArguments(argv) {
	const positional = argv.filter((argument) => !argument.startsWith("--"));
	const option = (name) =>
		argv
			.find((argument) => argument.startsWith(`--${name}=`))
			?.slice(`--${name}=`.length);
	const timeout =
		option("timeout") === undefined
			? DEFAULT_TIMEOUT_MS
			: Number(option("timeout"));
	const root =
		option("root") === undefined ? REPOSITORY : resolve(option("root"));
	return { positional, root, timeout };
}

// the runner's own marker is left out of the environment: a run started from inside another run is a child of it and
// reports to it, whatever the test file says
function runnerEnvironment() {
	const environment = { ...process.env };
	delete environment.NODE_TEST_CONTEXT;
	return environment;
}

// Node's structured reporter distinguishes an assertion from a crash, failed import or hook.
export default async function* mutationTestReporter(events) {
	let assertionFailed = false;
	let testErrored = false;
	let worked = false;
	for await (const event of events) {
		// Node reports an empty file as a synthetic passing test without an entryFile.
		if (
			event.type === "test:pass" &&
			event.data.entryFile &&
			event.data.details.type === "test" &&
			!event.data.skip &&
			!event.data.todo
		)
			worked = true;
		if (event.type !== "test:fail") continue;
		const error = event.data.details.error;
		if (error.failureType === "subtestsFailed") continue;
		if (
			error.failureType === "testCodeFailure" &&
			error.cause?.code === "ERR_ASSERTION"
		)
			assertionFailed = true;
		else testErrored = true;
	}
	if (assertionFailed && !testErrored) yield "assertion failed\n";
	else if (worked) yield "tests ran\n";
}

function testOutcome(testFile, timeout) {
	return new Promise((resolve, reject) => {
		const hasProcessGroup = process.platform !== "win32";
		const child = spawn(
			process.execPath,
			["--test", "--test-reporter=" + SCRIPT, testFile],
			{
				detached: hasProcessGroup,
				stdio: ["ignore", "pipe", "ignore"],
				env: runnerEnvironment(),
			},
		);
		let output = "";
		let timedOut = false;
		child.stdout.setEncoding("utf8").on("data", (chunk) => {
			output += chunk;
		});
		const timer = setTimeout(() => {
			timedOut = true;
			try {
				// The test file runs in a grandchild, which can still be looping when the runner stops.
				if (hasProcessGroup) process.kill(-child.pid, "SIGKILL");
				else child.kill("SIGKILL");
			} catch (error) {
				if (error.code !== "ESRCH") reject(error);
			}
		}, timeout);
		child.once("error", reject);
		child.once("close", (code) => {
			clearTimeout(timer);
			if (timedOut) resolve("timed out");
			else if (code === 0)
				resolve(output.trim() === "tests ran" ? "survived" : "invalid");
			else if (code === 1 && output.trim() === "assertion failed")
				resolve("killed");
			else resolve("test error");
		});
	});
}

function isInside(root, path) {
	const fromRoot = relative(root, path);
	return Boolean(
		fromRoot &&
			fromRoot !== ".." &&
			!fromRoot.startsWith(".." + sep) &&
			!isAbsolute(fromRoot),
	);
}

function resolveCopiedFile(work, path) {
	const target = realpathSync(join(work, path));
	if (!isInside(work, target))
		throw new Error(`${path} resolves outside the scratch tree`);
	if (!statSync(target).isFile())
		throw new Error(`${path} is not a file in the scratch tree`);
	return target;
}

function printCount(mutations, counts) {
	const {
		killed,
		survived,
		invalid,
		"timed out": timedOut,
		"test error": errors,
	} = counts;
	console.log(
		`mutate: ${mutations} mutations, ${killed} killed, ${survived} survived, ${invalid} invalid, ${timedOut} timed out, ${errors} test errors`,
	);
}

async function main() {
	const { positional, root, timeout } = parseArguments(process.argv.slice(2));
	if (positional.length !== 2 || !Number.isInteger(timeout) || timeout <= 0)
		return refuse(USAGE);
	const [modulePath, testPath] = positional.map((path) => resolve(path));
	for (const path of [modulePath, testPath]) {
		if (!existsSync(path)) return refuse(`no file ${path}`);
		if (!isInside(root, path))
			return refuse(`${path} lies outside the root ${root}`);
	}
	const moduleName = relative(root, modulePath);
	const testName = relative(root, testPath);
	const work = realpathSync(
		mkdtempSync(join(resolveScratchParent(REPOSITORY), "mutate-")),
	);
	try {
		const reports = join(root, "reports");
		const copyOptions = {
			recursive: true,
			verbatimSymlinks: true,
			filter: (path) => path !== reports && !NOT_COPIED.has(basename(path)),
		};
		function copyContents(source, destination) {
			for (const entry of readdirSync(source, { withFileTypes: true })) {
				const path = join(source, entry.name);
				if (!copyOptions.filter(path) || path === work) continue;
				const target = join(destination, entry.name);
				if (isInside(path, work)) {
					mkdirSync(target);
					copyContents(path, target);
				} else cpSync(path, target, copyOptions);
			}
		}
		copyContents(root, work);
		const source = readFileSync(resolveCopiedFile(work, moduleName), "utf8");
		const mutations = mutationsOf(source);
		const counts = {
			killed: 0,
			survived: 0,
			invalid: 0,
			"timed out": 0,
			"test error": 0,
		};
		if (!mutations.length) {
			printCount(0, counts);
			return refuse(`${moduleName} holds nothing to mutate`);
		}
		const testCopy = resolveCopiedFile(work, testName);
		const baseline = await testOutcome(testCopy, timeout);
		if (baseline !== "survived")
			return refuse(
				`${testName} fails on the module as it stands (${baseline}); a mutation proves nothing until it passes`,
			);
		const modulePosix = moduleName.split(sep).join(posix.sep);
		for (const mutation of mutations) {
			const moduleCopy = resolveCopiedFile(work, moduleName);
			writeFileSync(
				moduleCopy,
				source.slice(0, mutation.start) +
					mutation.replacement +
					source.slice(mutation.end),
				{
					flag: constants.O_WRONLY | constants.O_TRUNC | constants.O_NOFOLLOW,
				},
			);
			const syntax = spawnSync(process.execPath, ["--check", moduleCopy], {
				stdio: "ignore",
			});
			if (syntax.error || syntax.signal)
				throw new Error(syntax.error?.message ?? syntax.signal);
			const outcome =
				syntax.status === 0 ? await testOutcome(testCopy, timeout) : "invalid";
			counts[outcome]++;
			if (outcome !== "killed") {
				console.log(
					`mutate: ${modulePosix}:${mutation.line}: ${outcome}: ${mutation.operator}: ${mutation.before} → ${mutation.after}`,
				);
			}
		}
		printCount(mutations.length, counts);
		if (counts.survived) return EXIT_SOME_SURVIVED;
		if (!counts.killed || counts["timed out"] || counts["test error"])
			return EXIT_NOTHING_PROVED;
		return EXIT_NONE_SURVIVED;
	} catch (error) {
		return refuse(error.message);
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}

if (
	process.argv[1] &&
	existsSync(process.argv[1]) &&
	SCRIPT === realpathSync(process.argv[1])
) {
	process.exitCode = await main();
}
