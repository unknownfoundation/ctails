// A public page link needs a resolvable local target or a declared family source-link exception.
// Usage: [<site>] [--assembled=<folder>] [--root=<folder>]
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import {
	writeProblemLine,
	writeOutputReport,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { statSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import {
	parseHtml,
	listMarkupNodes as walkMarkup,
} from "../../../src/shared/build/html.mjs";

const PAGE = /\.html$/;
const NOT_A_PAGE_LINK = /^(?:[a-z][a-z0-9+.-]*:|#|\/|\[)/i;
const ANCHOR = "#",
	QUERY = "?";

/** @param {string} html */
function* readPageElements(html) {
	for (const node of walkMarkup(parseHtml(html)))
		if (node.type === "element") yield node;
}

const buildPageIdReader = (readTarget) => {
	const idsByPage = new Map();
	return (path) => {
		if (!idsByPage.has(path))
			idsByPage.set(
				path,
				new Set(
					[...readPageElements(readTarget(path))]
						.map(({ attributes }) => attributes.id)
						.filter(Boolean),
				),
			);
		return idsByPage.get(path);
	};
};

const checkPageLinks = (
	{ html, file, from },
	{ hasTarget, readPageIds, findings },
) => {
	let linksRead = 0;
	for (const {
		attributes: { href },
		attributeLocations,
	} of readPageElements(html)) {
		if (!href || NOT_A_PAGE_LINK.test(href)) continue;
		const [address, anchor = null] = href.split(ANCHOR);
		const path = address.split(QUERY)[0];
		if (!PAGE.test(path)) continue;
		linksRead++;
		const { start, end } = attributeLocations.href;
		const writtenHref = html.slice(start, end);
		const target = posix.normalize(posix.join(posix.dirname(from), path));
		if (target.startsWith("..") || !hasTarget(target)) {
			findings.push(
				`${file}: links to ${writtenHref}, a page no site builds (${target})`,
			);
			continue;
		}
		let id;
		try {
			id = anchor === null ? "" : decodeURIComponent(anchor);
		} catch {
			findings.push(
				`${file}: links to ${writtenHref}, which has invalid fragment encoding`,
			);
			continue;
		}
		if (id && !readPageIds(target).has(id))
			findings.push(
				`${file}: links to ${writtenHref}, and ${target} holds no element #${id}`,
			);
	}
	return linksRead;
};

const hasBuiltPage = (file) =>
	statSync(file, { throwIfNoEntry: false })?.isFile();

export const runLinks = (
	context,
	{
		args = [],
		readSettings,
		resolveAssemblyPath = resolve,
		hasBuiltFile = hasBuiltPage,
	} = {},
) => {
	const settings = readCheckBuildSettings(context, { readSettings });
	if ("failure" in settings)
		return buildSettingsFailureReport("links", settings.failure);
	const {
		root,
		selectedProducts,
		selectedProduct,
		resolveRelativePath,
		readFileText,
		listGeneratedFiles,
		buildCheckReport,
	} = context;
	const assemblyArg = args.find((arg) => arg.startsWith("--assembled="));
	if (assemblyArg === "--assembled=")
		return { code: 2, lines: [], problem: "links: --assembled needs a folder" };
	const assembled =
		assemblyArg &&
		resolveAssemblyPath(assemblyArg.slice("--assembled=".length));
	const dist = assembled ?? join(root, REPOSITORY_LAYOUT.distributionFolder);
	const roots = assembled
		? [dist]
		: selectedProducts.map((product) => join(dist, product));
	const findings = [];
	const targetEvidence = {
		findings,
		hasTarget: (target) => hasBuiltFile(join(dist, target)),
		readPageIds: buildPageIdReader((target) =>
			readFileText(join(dist, target)),
		),
	};
	let pagesRead = 0;
	let linksRead = 0;
	for (const folder of roots) {
		for (const file of listGeneratedFiles(folder, (name) => PAGE.test(name))) {
			const from = posix.relative(
				dist.split("\\").join("/"),
				file.split("\\").join("/"),
			);
			if (
				assembled &&
				selectedProduct &&
				from.split("/")[0] !== selectedProduct
			)
				continue;
			pagesRead++;
			linksRead += checkPageLinks(
				{
					html: readFileText(file),
					file: resolveRelativePath(file),
					from,
				},
				targetEvidence,
			);
		}
	}
	return buildCheckReport("links", findings, [
		[pagesRead, "built pages", "no site has a built page (build the sites)"],
		[linksRead, "links to pages", "no built page links to a page"],
	]);
};

if (import.meta.main) {
	const args = process.argv.slice(2);
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const report = runLinks(context, { args });
	if (report.problem) writeProblemLine(report.problem);
	process.exitCode = writeOutputReport(report);
}
