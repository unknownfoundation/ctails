// Crawler metadata must keep reference service names out of its release fields.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import {
	parseHtml,
	listMarkupNodes as elements,
} from "../../../src/shared/build/html.mjs";

const VENDOR_PREFIX = /^(?:Amazon|AWS)\s+/i;

const readWords = (text) =>
	text
		.normalize("NFKC")
		.toLowerCase()
		.match(/[\p{L}\p{N}]+/gu)
		?.join(" ") ?? "";

const listServiceNames = ({ root, hasPath, readFileText, listCheckFiles }) => {
	const readJson = (path) => JSON.parse(readFileText(path));
	const soupCards = listCheckFiles(
		join(root, COMMAND_PATHS.referenceCardFolder),
		(name) => name.endsWith(".json"),
	);
	const sunsetData = join(root, COMMAND_PATHS.cloudsunsetRegisterFolder);
	const sunsetRecords = [
		COMMAND_PATHS.entriesFile,
		COMMAND_PATHS.renamesFile,
		COMMAND_PATHS.versionsFile,
	]
		.map((name) => join(sunsetData, name))
		.filter(hasPath);
	return [
		...soupCards.flatMap((file) =>
			readJson(file).flatMap((card) => [
				card.name.text,
				card.shortName?.text,
				...(card.formerNames?.map((name) => name.text) ?? []),
			]),
		),
		...sunsetRecords.flatMap((file) =>
			readJson(file).flatMap(({ record }) => [
				record.name,
				record.old_name,
				record.new_name,
			]),
		),
	].filter(Boolean);
};

const buildServiceMarks = (serviceNames) => {
	const marks = new Map();
	for (const name of [...serviceNames, "AWS", "Amazon"]) {
		const bare = name.replace(VENDOR_PREFIX, "");
		for (const variant of [name, bare]) {
			const normalized = readWords(variant);
			if (normalized) marks.set(normalized, variant);
		}
	}
	const alternatives = [...marks.keys()].sort(
		(first, second) => second.length - first.length,
	);
	const mark = new RegExp("(?:^| )(" + alternatives.join("|") + ")(?= |$)");
	return { marks, mark };
};

export const runMetadata = (context) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		hasPath,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
		listGeneratedFiles,
	} = context;
	const serviceNames = listServiceNames(context);
	const { mark, marks } = buildServiceMarks(serviceNames);

	const findings = [];
	let pagesRead = 0;
	let tagsRead = 0;

	const checkPages = (pages) => {
		pagesRead += pages.length;
		for (const file of pages) {
			for (const node of elements(parseHtml(readFileText(file)))) {
				if (node.name !== "meta") continue;
				tagsRead++;
				for (const [name, value] of Object.entries(node.attributes)) {
					const match =
						mark.exec(readWords(value)) ?? mark.exec(readWords(name));
					if (!match) continue;
					findings.push(
						`${resolveRelativePath(file)}:${node.line}: <meta> ${name} contains ${marks.get(match[1])}`,
					);
					break;
				}
			}
		}
	};

	const readPages = (folder) =>
		listGeneratedFiles(folder, (name) => name.endsWith(".html"));
	for (const product of selectedProducts) {
		const pages = readPages(
			join(root, REPOSITORY_LAYOUT.distributionFolder, product),
		);
		if (
			!pages.length &&
			(selectedProduct ||
				hasPath(
					join(
						root,
						REPOSITORY_LAYOUT.sourceFolder,
						product,
						REPOSITORY_LAYOUT.pageSettings,
					),
				))
		)
			findings.push(`${product}: no built page`);
		checkPages(pages);
	}
	if (
		!selectedProduct &&
		hasPath(join(root, REPOSITORY_LAYOUT.assembledLanding))
	)
		checkPages([join(root, REPOSITORY_LAYOUT.assembledLanding)]);
	if (!serviceNames.length)
		findings.push("no service names in the converted catalogue");
	return buildCheckReport("metadata", findings, [
		[pagesRead, "built pages", "build the sites first"],
		[tagsRead, "meta tags", "no meta elements in the built pages"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runMetadata(context));
}
