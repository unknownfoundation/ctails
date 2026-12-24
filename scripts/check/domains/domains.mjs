// A product may link to another site’s page but may load only its own or family resources.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join, dirname, resolve, sep } from "node:path";
import { FAMILY_OUTPUT_FOLDER } from "../../../src/shared/build/places.mjs";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { listVisualReferences } from "../../shared/delivery/build-page-resource-graph.mjs";

const DOMAIN_SCAN_FILE_EXTENSION = /\.(m?js|py|json|html|css)$/;
const ADDRESS_SCHEME = /^[a-z]+:/i;
const ADDRESS_TRAILER = /[?#]/;

const checkSourceReferences = (files, others, findings) => {
	let count = 0;
	for (const { path, text } of files) {
		count++;
		text.split("\n").forEach((line, i) => {
			// A template interpolation stands for a path segment. A relative address may reach a page, never a source or asset.
			const paths = line.replace(/\$\{[^{}]*\}/g, "segment");

			for (const otherProduct of others)
				if (
					new RegExp(
						`((?:src/(?:apps/)?|data/)${otherProduct}/|['"\x60/(]\\.\\./(\\.\\./)*${otherProduct}/(?!index\\.html|[\\w/-]*\\.html))`,
					).test(paths)
				)
					findings.push(`${path}:${i + 1}: reaches ${otherProduct}`);
		});
	}
	return count;
};

/** @param {string} text */
function* readResourcePaths(text) {
	for (const node of listMarkupNodes(parseHtml(text))) {
		if (node.type !== "element") continue;
		const paths = new Set(
			[node.attributes.href, node.attributes.src, ...listVisualReferences(node)]
				.filter(Boolean)
				.map((address) => address.split(ADDRESS_TRAILER, 1)[0]),
		);

		for (const path of paths)
			if (path && !ADDRESS_SCHEME.test(path) && !path.endsWith(".html"))
				yield path;
	}
}

/**
 * @param {Iterable<{path: string, file: string, text: string}>} pages
 * @param {{allowedFolders: string[], distribution: string, findings: string[]}} options
 */
const checkPageResources = (
	pages,
	{ allowedFolders, distribution, findings },
) => {
	let count = 0;
	for (const { path, file, text } of pages) {
		count++;
		for (const address of readResourcePaths(text)) {
			const to =
				address.startsWith("/") && !address.startsWith("//")
					? join(distribution, address)
					: resolve(dirname(file), address);
			if (!allowedFolders.some((folder) => to.startsWith(folder + sep)))
				findings.push(
					`${path}: loads ${address}, outside its product and shared resources`,
				);
		}
	}
	return count;
};

export const checkDomains = (
	scopes,
	{ discoveredProducts, distribution, buildCheckReport },
) => {
	/** @type {string[]} */
	const findings = [];
	let filesRead = 0;
	let pagesRead = 0;
	for (const { product, files, pages } of scopes) {
		const others = discoveredProducts.filter(
			(candidate) => candidate !== product,
		);
		filesRead += checkSourceReferences(files, others, findings);
		pagesRead += checkPageResources(pages, {
			allowedFolders: [
				join(distribution, product),
				join(distribution, FAMILY_OUTPUT_FOLDER),
			],
			distribution,
			findings,
		});
	}
	return buildCheckReport("domains", findings, [
		[filesRead, "files", "no app holds a source file"],
		[pagesRead, "built pages", "no page under dist/ (build the site)"],
	]);
};

const runDomains = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const {
		root,
		selectedProducts,
		discoveredProducts,
		resolveRelativePath,
		readFileText,
		listCheckFiles,
		listGeneratedFiles,
		buildCheckReport,
	} = context;
	const distribution = join(root, REPOSITORY_LAYOUT.distributionFolder);
	function* readFiles(folders) {
		const paths = folders.flatMap((folder) =>
			listCheckFiles(folder, (name) => DOMAIN_SCAN_FILE_EXTENSION.test(name)),
		);
		for (const file of paths)
			yield { path: resolveRelativePath(file), text: readFileText(file) };
	}
	function* readPages(folder) {
		for (const file of listGeneratedFiles(folder, (name) =>
			name.endsWith(".html"),
		))
			yield { file, path: resolveRelativePath(file), text: readFileText(file) };
	}
	const scopes = selectedProducts.map((product) => ({
		product,
		files: readFiles(
			["src", "data"].map((folder) => join(root, folder, product)),
		),
		pages: readPages(join(distribution, product)),
	}));
	return writeOutputReport(
		checkDomains(scopes, {
			discoveredProducts,
			distribution,
			buildCheckReport,
		}),
	);
};

if (import.meta.main) process.exitCode = runDomains(process.argv.slice(2));
