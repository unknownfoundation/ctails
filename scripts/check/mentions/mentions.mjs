// Check machine mentions in tracked text and apply prose rules to authored explanations.
// Usage: [<site>] [--root=<folder>]

import { basename, join } from "node:path";
import { tokenizer } from "acorn";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import {
	readComments,
	readDiagnosticRanges,
	readScriptSourceComments,
} from "./check-comments.mjs";
import {
	buildMachineNameChecks,
	hasMachinePath,
} from "./check-machine-mentions.mjs";
import {
	COMMENT_LINK,
	containsNamedMention,
	hasAbsolutePath,
	hasRepositoryPath,
	readCommentHistoryFindings,
	readProseFindings,
	readWorkingFolderFindings,
} from "./check-prose.mjs";
import { MENTIONS } from "./settings.mjs";

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const PRODUCT_DATA_PATH = /^data\/[^/]+\//;

const SOURCE_EXTENSION = /\.(?:m?js|py|css|html|svg|json|ya?ml)$/;

const SETTINGS_AND_TEXT_EXTENSION = /\.(?:toml|txt)$/;

const AUTHORED_CODE_PATH = /^(?:src|tests|scripts)\//;

const { quotedTextLength: QUOTED_TEXT_LENGTH } = MENTIONS;

const readAwsNames = ({ root, hasPath, readFileText, listCheckFiles }) => {
	// Match longer AWS names first so a shorter name cannot leave a partial false hit.
	const areas = join(root, COMMAND_PATHS.referenceAreaFolder);
	return (
		hasPath(areas)
			? listCheckFiles(areas, (fileName) => fileName.endsWith(".json"))
			: []
	)
		.flatMap((file) => {
			const area = JSON.parse(readFileText(file));
			const cards = JSON.parse(
				readFileText(join(areas, COMMAND_PATHS.cardsFolder, basename(file))),
			);

			return [
				area.name.text,
				...cards.flatMap((card) => [card.name.text, card.shortName?.text]),
			];
		})
		.filter((name) => typeof name === "string" && containsNamedMention(name))
		.sort((firstName, secondName) => secondName.length - firstName.length);
};

const readProseLines = (file, source, path) => {
	const proseLines = new Map();
	const commentLines = new Map();
	const scriptCommentLines = new Map();
	const comments = [...readComments(file, source, MENTIONS)];
	const isScript = JAVASCRIPT_EXTENSION.test(file);
	const scriptSource = path.startsWith(COMMAND_PATHS.toolPrefix);
	let scriptComments;
	if (scriptSource && !file.endsWith(".json")) {
		if (isScript) {
			scriptComments = readScriptSourceComments(file, source);
		} else {
			scriptComments = comments;
		}
	} else {
		scriptComments = [];
	}
	const commentOffsets = new Set(comments.map((token) => token.index));
	const authoredOffsets = new Set(scriptComments.map((token) => token.index));
	const tokens = [
		...comments,
		...scriptComments.filter((token) => !commentOffsets.has(token.index)),
	];
	const allCommentOffsets = new Set(tokens.map((token) => token.index));

	if (isScript) tokens.push(...readDiagnosticRanges(source));

	let from = 0;
	let line = 1;

	for (const token of tokens.sort(
		(firstToken, secondToken) => firstToken.index - secondToken.index,
	)) {
		line += source.slice(from, token.index).split("\n").length - 1;
		from = token.index;
		for (const [offset, text] of token[0].split("\n").entries()) {
			const number = line + offset;
			proseLines.set(number, `${proseLines.get(number) ?? ""} ${text}`);
			if (allCommentOffsets.has(token.index))
				commentLines.set(number, `${commentLines.get(number) ?? ""} ${text}`);
			if (authoredOffsets.has(token.index))
				scriptCommentLines.set(
					number,
					`${scriptCommentLines.get(number) ?? ""} ${text}`,
				);
		}
	}

	return { proseLines, commentLines, scriptCommentLines };
};

const checkScriptComment = (location, comment, findings) => {
	const quote = comment.trim().slice(0, QUOTED_TEXT_LENGTH);

	if (comment.search(COMMENT_LINK) !== -1)
		findings.push(`${location}: a link in a script comment: ${quote}`);
	if (hasRepositoryPath(comment, CHECK_CONTEXT.reader.rootFolders))
		findings.push(
			`${location}: a repository path in a script comment: ${quote}`,
		);
};

const hasSourceProse = (path) =>
	SOURCE_EXTENSION.test(path) &&
	(!PRODUCT_DATA_PATH.test(path) ||
		path.startsWith(COMMAND_PATHS.cloudforestContentPrefix) ||
		path.endsWith(SHARED_PATHS.schemaSuffix));

const readMachineFindings = (
	text,
	{ pathText, prose, location, machineNameChecks },
) => {
	const findings = [];
	if (
		hasMachinePath(pathText) &&
		!(hasAbsolutePath(prose) && hasMachinePath(prose))
	)
		findings.push(`${location}: an absolute path or home path`);
	for (const { pattern, reason } of machineNameChecks) {
		if (pattern.test(text)) findings.push(`${location}: ${reason}`);
	}
	return findings;
};

const readFileFindings = (
	file,
	source,
	{ path, awsNames, machineNameChecks, hasSiteFile },
) => {
	const findings = [];
	const isDocument = path.endsWith(".md");
	const sourceProse = hasSourceProse(path)
		? readProseLines(file, source, path)
		: undefined;
	let pathText = source;
	try {
		pathText =
			JAVASCRIPT_EXTENSION.test(file) && hasMachinePath(source)
				? [...tokenizer(source, { ecmaVersion: "latest" })]
						.filter((token) => token.type.label === "regexp")
						.reduce(
							(text, { start, end }) =>
								text.slice(0, start) +
								" ".repeat(end - start) +
								text.slice(end),
							source,
						)
				: source;
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
		// A malformed script still has readable path text and must not hide other findings.
	}
	const pathLines = pathText.split("\n");

	for (const [index, text] of source.split("\n").entries()) {
		const line = index + 1;
		const location = `${path}:${line}`;
		const prose = isDocument ? text : (sourceProse?.proseLines.get(line) ?? "");
		findings.push(
			...readMachineFindings(text, {
				pathText: pathLines[index],
				prose,
				location,
				machineNameChecks,
			}),
		);
		if (sourceProse)
			findings.push(...readWorkingFolderFindings(location, text, prose));
		if (prose) findings.push(...readProseFindings(prose, location, awsNames));
		const authoredComment = sourceProse?.commentLines.get(line);
		if (authoredComment && AUTHORED_CODE_PATH.test(path))
			findings.push(
				...readCommentHistoryFindings(authoredComment, location, hasSiteFile),
			);
		const comment = sourceProse?.scriptCommentLines.get(line);
		if (comment) checkScriptComment(location, comment, findings);
	}
	return findings;
};

export const runMentions = (context) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		resolveRelativePath,
		readFileText,
		hasPath,
		listCheckFiles,
		buildCheckReport,
	} = context;
	const awsNames = readAwsNames(context);
	const machineNameChecks = buildMachineNameChecks();
	const findings = [];
	let filesRead = 0;
	const productRoots = selectedProducts.flatMap((product) =>
		["src", "data"].map((folder) => join(root, folder, product)),
	);
	const roots = selectedProduct
		? [
				...productRoots,
				join(root, REPOSITORY_LAYOUT.documentationFolder, selectedProduct),
			]
		: [root];
	for (const file of roots.flatMap((folder) => listCheckFiles(folder))) {
		const path = resolveRelativePath(file);
		if (
			!(
				path.endsWith(".md") ||
				SOURCE_EXTENSION.test(path) ||
				SETTINGS_AND_TEXT_EXTENSION.test(path)
			)
		)
			continue;
		findings.push(
			...readFileFindings(file, readFileText(file), {
				path,
				awsNames,
				machineNameChecks,
				hasSiteFile:
					path.startsWith("src/") && path.endsWith(".css")
						? (reference) =>
								hasPath(
									reference.startsWith("scripts/")
										? join(root, reference)
										: join(root, ...path.split("/").slice(0, 2), reference),
								)
						: undefined,
			}),
		);
		filesRead++;
	}

	return buildCheckReport("mentions", findings, [
		[filesRead, "docs and code files", "no doc and no code file in scope"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runMentions(context));
}
