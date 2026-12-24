// Names and locale keys need the agreed vocabulary and grammar across all products.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import {
	ICON_PACKAGE,
	FOREST_WORD_NAMESPACE as forestWordNamespace,
	FOREST_LAYOUT as forestLayout,
} from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import {
	readForestScreenClasses,
	readLayoutConfigKeys,
} from "./read-config-keys.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { resolveLocaleNamespace } from "../../../src/shared/build/words.mjs";
import {
	isSourceRecordFile,
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../src/shared/build/source-record.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";
import { basename, dirname, join } from "node:path";
import { isLocaleWord } from "../locales/is-locale-word.mjs";
import { readCallableFindings } from "./read-callable-findings.mjs";
import { isConvertedRecordPath } from "../../shared/config/product-features.mjs";

const MARKDOWN_TABLE_DIVIDER = /^-+$/;

const AUTHORED_FILE_SUFFIX =
	/(?:\.(?:tokens|schema|motion|test|build|sample))?\.[a-z0-9]+$/i;

const FILE_NAME_WORD_SEPARATOR = /[-_.]/;

const SCRIPT_EXTENSION = /\.m?js$/;

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const LOWER_CAMEL = /^[a-z][a-zA-Z0-9]*$/;

const STOP_WORDS = [
	"misc",
	"stuff",
	"thing",
	"kit",
	"helpers",
	"utils",
	"new",
	"old",
	"tmp",
	"final",
	"looks",
	"middle",
	"corners",
];

const HISTORY = /(^|-)(v|p|f)-|strip-3|marks-3|sheet-3|-\d+$/;

// External asset maps require the names supplied with the assets.
const KEPT_PATHS = [
	/^fonts\//,
	/\/fonts\//,
	/(^|\/)README\.md$/,
	/(^|\/)NOTE\.md$/,
	/(^|\/)data\.js$/,
];

// A glossary restriction does not apply when the same word names a different concept.
const OTHER_MEANING_WORDS = [
	"title",
	"out",
	"whole",
	"credits",
	"nav",
	"raised",
	"badge",
	"played",
	"q",
	"option",
	"timeout",
];

const [WORD, NOT, CELLS] = [1, 3, 5];

const NAMESPACE = /^[a-z]+$/;

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;

const CSS_CLASS = /(?<![\w-])\.([a-zA-Z][\w-]*)/g;

const CSS_PROPERTY = /--([a-zA-Z][\w-]*)/g;

const CSS_ATTRIBUTE = /\[data-([a-z][a-z-]*)/g;

const readBannedWords = ({ root, hasPath, readFileText }) => {
	const glossaryFile = join(
		root,
		REPOSITORY_LAYOUT.documentationFolder,
		COMMAND_PATHS.developmentFolder,
		COMMAND_PATHS.glossaryFile,
	);
	const glossary =
		(hasPath(glossaryFile) ? readFileText(glossaryFile) : "")
			.split("## Words every site shares")[1]
			?.split("\n## ")[0] || "";
	return new Map(
		glossary
			.split("\n")
			.map((line) => line.split("|").map((cell) => cell.trim()))
			.filter(
				(cells) =>
					cells.length === CELLS &&
					cells[WORD] &&
					cells[WORD] !== "Word" &&
					!MARKDOWN_TABLE_DIVIDER.test(cells[WORD]),
			)
			.flatMap((cells) =>
				cells[NOT]
					.split(",")
					.map((word) => word.trim())
					.filter((word) => word && !OTHER_MEANING_WORDS.includes(word))
					.map((word) => [word, cells[WORD]]),
			),
	);
};

const readForestGames = ({ root, hasPath, readFileText }) => {
	const catalogue = resolveSourceRecordPath(
		join(root, COMMAND_PATHS.tableProductSettings),
		hasPath,
	);
	return new Set(
		hasPath(catalogue) ? readSourceRecord(readFileText(catalogue)).games : [],
	);
};

const readIconPackagePaths = (
	{ root, hasPath, readFileText, resolveRelativePath },
	findings,
) => {
	const manifest = resolveSourceRecordPath(
		join(root, COMMAND_PATHS.awsIconManifest),
		hasPath,
	);
	if (!hasPath(manifest)) return { icons: [], manifestsRead: 0 };
	let manifestsRead = 0;
	try {
		const source = readFileText(manifest);
		manifestsRead++;
		const files = readSourceRecord(source)?.files;
		if (files && typeof files === "object" && !Array.isArray(files))
			return { icons: Object.keys(files), manifestsRead };
		findings.push(`${resolveRelativePath(manifest)}: files must be an object`);
	} catch (error) {
		const problem =
			error instanceof SyntaxError
				? `invalid JSON (${error.message})`
				: `cannot read manifest (${error.code ?? error.message})`;
		findings.push(`${resolveRelativePath(manifest)}: ${problem}`);
	}

	return { icons: [], manifestsRead };
};

const buildNameFindingWriter =
	({ findings, observations }) =>
	(path, subject, message) => {
		if (
			path.startsWith(REPOSITORY_LAYOUT.siteTestPrefix) ||
			path === REPOSITORY_LAYOUT.siteTests
		)
			observations.push({ path, subject, message });
		else findings.push(message);
	};

const checkCssNames = (
	folder,
	context,
	{ checkBannedName, writeNameFinding },
) => {
	const { listCheckFiles, readFileText, resolveRelativePath } = context;
	const visitedClasses = new Set();

	for (const filePath of listCheckFiles(folder, (fileName) =>
		fileName.endsWith(".css"),
	)) {
		const css = readFileText(filePath).replace(CSS_COMMENT, "");
		for (const match of css.matchAll(CSS_CLASS)) {
			const className = match[1];
			if (visitedClasses.has(className)) continue;
			visitedClasses.add(className);
			if (HISTORY.test(className) || STOP_WORDS.includes(className))
				writeNameFinding(
					resolveRelativePath(filePath),
					`class ${className} history`,
					`${resolveRelativePath(filePath)}: class ".${className}" names its history, its place in a row or a stop word`,
				);
			checkBannedName(resolveRelativePath(filePath), "class", `.${className}`);
		}
		for (const [, propertyName] of css.matchAll(CSS_PROPERTY))
			if (!visitedClasses.has(`--${propertyName}`)) {
				visitedClasses.add(`--${propertyName}`);
				checkBannedName(
					resolveRelativePath(filePath),
					"custom property",
					`--${propertyName}`,
				);
			}
		for (const [, attributeName] of css.matchAll(CSS_ATTRIBUTE))
			if (!visitedClasses.has(`data-${attributeName}`)) {
				visitedClasses.add(`data-${attributeName}`);
				checkBannedName(
					resolveRelativePath(filePath),
					"data attribute",
					`data-${attributeName}`,
				);
			}
	}
};

const readWordKeys = (words, prefix = "") => {
	return Object.entries(words).flatMap(([key, value]) => {
		if (key.startsWith("_")) {
			return [];
		}
		if (isLocaleWord(value)) {
			return [prefix + key];
		}
		if (value && typeof value === "object" && !Array.isArray(value)) {
			return readWordKeys(value, `${prefix + key}.`);
		}
		return [];
	});
};

const readFileStem = (fileName) => fileName.replace(AUTHORED_FILE_SUFFIX, "");

const buildNameReader =
	({ judgedNames, packagedIcons, writeNameFinding }) =>
	(path, fileName, { isFile = false } = {}) => {
		judgedNames.add(path);
		if (KEPT_PATHS.some((pattern) => pattern.test(path))) return;
		if (
			path.startsWith(ICON_PACKAGE) &&
			packagedIcons.has(path.slice(ICON_PACKAGE.length))
		)
			return;

		const fileStem = readFileStem(fileName);

		if (!(KEBAB.test(fileStem) || (isFile && SCRIPT_EXTENSION.test(fileName))))
			writeNameFinding(
				path,
				"file or folder form",
				`${path}: "${fileName}" is not kebab-case`,
			);
		else if (HISTORY.test(fileStem))
			writeNameFinding(
				path,
				"file or folder history",
				`${path}: "${fileName}" names its history or its place in a row`,
			);
		if (STOP_WORDS.some((word) => fileStem.split("-").includes(word)))
			writeNameFinding(
				path,
				"file or folder stop word",
				`${path}: "${fileName}" is on the stop list`,
			);
	};

const readNameWords = (name) =>
	name
		.replace(/([a-z0-9])([A-Z])/g, "$1-$2")
		.toLowerCase()
		.split(FILE_NAME_WORD_SEPARATOR);

const buildBannedNameCheck =
	({ bannedWords, writeNameFinding }) =>
	(where, kind, name) => {
		const word = readNameWords(name).find((candidate) =>
			bannedWords.has(candidate),
		);

		if (word)
			writeNameFinding(
				where,
				`${kind} ${name} glossary`,
				`${where}: ${kind} "${name}" says "${word}", which the glossary calls "${bannedWords.get(word)}"`,
			);
	};

const checkFileNames = (context, readNameToken, judgedNames) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		listCheckFiles,
		resolveRelativePath,
	} = context;
	const roots = [
		...selectedProducts.flatMap((product) =>
			["src", "data"].map((folder) => join(root, folder, product)),
		),
		join(root, REPOSITORY_LAYOUT.familyFolder),
		...(!selectedProduct ? [join(root, REPOSITORY_LAYOUT.siteTests)] : []),
	];
	for (const rootFolder of roots) {
		for (const filePath of listCheckFiles(rootFolder)) {
			const relativePath = resolveRelativePath(filePath);
			readNameToken(relativePath, basename(filePath), { isFile: true });
			for (let folder = dirname(filePath); ; folder = dirname(folder)) {
				if (!judgedNames.has(resolveRelativePath(folder)))
					readNameToken(resolveRelativePath(folder), basename(folder));
				if (folder === rootFolder) break;
			}
		}
	}
	if (!selectedProduct) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder);
		for (const path of listCheckFiles(
			sourceFolder,
			(_name, file) => dirname(file) === sourceFolder,
		))
			readNameToken(resolveRelativePath(path), basename(path), {
				isFile: true,
			});
	}
};

const checkLocaleNames = (
	context,
	{ forestGames, findings, readNamespace, checkBannedName },
) => {
	const {
		root,
		selectedProducts,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
	} = context;
	let keysRead = 0;
	// The locale folder owns namespaces, so word keys do not repeat the namespace within each file.

	for (const folder of [
		...selectedProducts.map((product) =>
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.localeFolder,
			),
		),
		join(root, REPOSITORY_LAYOUT.familyFolder, REPOSITORY_LAYOUT.localeFolder),
	]) {
		for (const filePath of listCheckFiles(
			folder,
			(file) => isSourceRecordFile(file) && !file.endsWith(".schema.json"),
		)) {
			const namespace = readNamespace(filePath);
			if (!NAMESPACE.test(namespace))
				findings.push(
					`${resolveRelativePath(filePath)}: namespace "${namespace}" is not one lowercase word`,
				);
			for (const key of readWordKeys(
				readSourceRecord(readFileText(filePath)),
			)) {
				keysRead++;
				if (
					key
						.split(".")
						.some(
							(segment, index) =>
								!(
									LOWER_CAMEL.test(segment) ||
									(index === 0 &&
										forestWordNamespace.test(resolveRelativePath(filePath)) &&
										forestGames.has(segment))
								),
						)
				)
					findings.push(
						`${resolveRelativePath(filePath)}: key "${namespace}.${key}" is not lowerCamel segments`,
					);
				checkBannedName(
					resolveRelativePath(filePath),
					"key",
					`${namespace}.${key}`,
				);
			}
		}
	}
	return keysRead;
};

const checkProductNames = (
	context,
	{ forestGames, forestScreens, findings },
	checks,
) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
	} = context;
	const { checkBannedName } = checks;
	for (const product of selectedProducts) {
		const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
		for (const filePath of listCheckFiles(
			join(sourceFolder, REPOSITORY_LAYOUT.configurationFolder),
			(file, path) =>
				isSourceRecordFile(file) &&
				!isConvertedRecordPath(resolveRelativePath(path)),
		)) {
			const source = readFileText(filePath);
			if (filePath.endsWith(".mjs") && !findSourceRecordModule(source))
				continue;
			const path = resolveRelativePath(filePath);
			const keys = readLayoutConfigKeys(readSourceRecord(source), path, {
				forestScreens,
				findings,
			});
			for (const key of new Set(keys)) {
				if (
					!(
						LOWER_CAMEL.test(key) ||
						(forestLayout.test(path) && forestGames.has(key))
					)
				)
					findings.push(`${path}: config key "${key}" is not lowerCamel`);
				checkBannedName(path, "config key", key);
			}
		}
		checkCssNames(sourceFolder, context, checks);
	}
	if (!selectedProduct) {
		checkCssNames(join(root, REPOSITORY_LAYOUT.familyFolder), context, checks);
		checkCssNames(join(root, REPOSITORY_LAYOUT.siteTests), context, checks);
	}
};

export const runNames = (
	checkContext,
	readNamespace = resolveLocaleNamespace,
) => {
	const { buildCheckReport } = checkContext;
	const bannedWords = readBannedWords(checkContext);
	const forestGames = readForestGames(checkContext);
	const forestScreens = readForestScreenClasses(checkContext);
	const findings = [];
	const observations = [];
	const judgedNames = new Set();
	const { icons, manifestsRead } = readIconPackagePaths(checkContext, findings);
	const packagedIcons = new Set(icons);
	const writeNameFinding = buildNameFindingWriter({ findings, observations });
	const checkBannedName = buildBannedNameCheck({
		bannedWords,
		writeNameFinding,
	});
	const readNameToken = buildNameReader({
		judgedNames,
		packagedIcons,
		writeNameFinding,
	});

	checkFileNames(checkContext, readNameToken, judgedNames);
	const keysRead = checkLocaleNames(checkContext, {
		forestGames,
		findings,
		readNamespace,
		checkBannedName,
	});
	checkProductNames(
		checkContext,
		{ forestGames, forestScreens, findings },
		{ writeNameFinding, checkBannedName },
	);
	findings.push(...readCallableFindings(checkContext));
	findings.push(...observations.map(({ message }) => message));
	return buildCheckReport("names", findings, [
		[
			judgedNames.size,
			"file and folder names",
			"no file under an app or the shared folder",
		],
		[
			bannedWords.size,
			"banned words",
			'the glossary holds no table "Words every site shares" with a "Not" column',
		],
		[keysRead, "word keys"],
		[manifestsRead, "icon manifests"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runNames(context));
}
