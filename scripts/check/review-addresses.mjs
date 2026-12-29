// Publication must keep review-only queries out while preserving declared public dates.
// Usage: [<site>] [--root=<folder>]
// Build: published
// Products: all-public
import { REVIEW_RELEASE } from "../../src/shared/build/review-addresses.mjs";
import { resolveSourceRecordPath } from "../../src/shared/build/source-record.mjs";
import { writeOutputReport } from "../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "./check-policies/settings.mjs";
import { SHARED_PATHS } from "../shared/config/command-paths.mjs";
import { PRODUCT_FEATURES } from "../shared/config/product-features.mjs";
import { buildProductFeatureReader } from "../shared/repository/build-product-feature-reader.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../shared/config/check-context.mjs";
import { statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readRegisteredQueries } from "../../src/shared/build/read-registered-queries.mjs";
import {
	parseHtml,
	listMarkupNodes as elements,
} from "../../src/shared/build/html.mjs";
import { isExecutableScriptType } from "../shared/delivery/markup-evidence.mjs";
import {
	parseScript,
	readMemberName,
	readString,
	readScriptNodes,
} from "../shared/syntax/read-program.mjs";

const ROOT_RELATIVE_URL_PREFIX = /^\/(?!\/)/;

const HTTP_PROTOCOL = /^https?:$/;

const EVENT_ATTRIBUTE_PREFIX = /^on[a-z]/;

const JAVASCRIPT_EXTENSION = /\.(?:m?js)$/;

const isObjectMember = (node, object, property) => {
	return readMemberName(node) === property && node.object?.name === object;
};

const isLocationSearch = (node) => {
	return (
		readMemberName(node) === "search" &&
		(node.object?.name === "location" ||
			readMemberName(node.object) === "location")
	);
};

const isQueryMethod = (node) => {
	return (
		["get", "has", "getAll"].includes(readMemberName(node)) &&
		readMemberName(node.object) === "searchParams"
	);
};

const readProjectedParameters = (nodes) => {
	const projectedParameters = new Set();

	for (const node of nodes) {
		let binding;
		if (node.type === "VariableDeclarator") {
			binding = node.id;
		} else {
			if (node.type === "AssignmentExpression" && node.operator === "=") {
				binding = node.left;
			} else {
				binding = undefined;
			}
		}
		const value = node.type === "VariableDeclarator" ? node.init : node.right;
		if (binding?.type === "Identifier" && readMemberName(value) === "params")
			projectedParameters.add(binding.name);
	}

	return projectedParameters;
};

const isPublicDay = (node, projected, parameters) => {
	return (
		parameters.includes(readString(node)) ||
		(parameters.includes(readMemberName(node)) &&
			projected.has(node.object?.name))
	);
};

const bindDateRead = (node, projected, { allowed, parameters }) => {
	if (
		readMemberName(node.callee) !== "get" ||
		node.arguments.length !== 1 ||
		!isPublicDay(node.arguments[0], projected, parameters)
	)
		return;

	const receiver = node.callee.object;

	if (
		receiver.type === "NewExpression" &&
		receiver.callee.name === "URLSearchParams" &&
		receiver.arguments.length === 1 &&
		isLocationSearch(receiver.arguments[0])
	) {
		allowed.add(receiver.arguments[0]);
	} else if (
		readMemberName(receiver) === "searchParams" &&
		receiver.object.type === "NewExpression" &&
		receiver.object.callee.name === "URL" &&
		receiver.object.arguments.length === 1 &&
		isObjectMember(receiver.object.arguments[0], "location", "href")
	) {
		allowed.add(node.callee);
	}
};

const isPreservedAddress = (node, allowed) => {
	const [state, title, address, ...extra] = node.arguments;

	if (
		isObjectMember(node.callee, "history", "replaceState") &&
		extra.length === 0 &&
		state?.type === "Literal" &&
		state.value === null &&
		readString(title) === "" &&
		address?.type === "BinaryExpression" &&
		address.operator === "+" &&
		isObjectMember(address.left, "location", "pathname") &&
		isLocationSearch(address.right)
	)
		allowed.add(address.right);
};

const hasReviewQueryReader = (source, { publicDate }) => {
	const ast = parseScript(source, COMMAND_PATHS.publicationModule);
	const nodes = [...readScriptNodes(ast)].map(({ node }) => node);
	const allowedNodes = new Set();

	if (publicDate?.length) {
		const projected = readProjectedParameters(nodes);
		for (const node of nodes) {
			if (node.type !== "CallExpression") continue;
			bindDateRead(node, projected, {
				allowed: allowedNodes,
				parameters: publicDate,
			});
			isPreservedAddress(node, allowedNodes);
		}
	}

	return nodes.some(
		(node) =>
			!allowedNodes.has(node) &&
			(isLocationSearch(node) || isQueryMethod(node)),
	);
};

const resolveLocalDestination = (destination, { base, build, origin }) => {
	const address = new URL(destination, base);

	// A site-root path resolves from the publication root regardless of the build folder.
	if (base.protocol === "file:" && ROOT_RELATIVE_URL_PREFIX.test(destination))
		return address.host === base.host ? address : null;

	if (address.protocol === "file:") {
		const path = relative(build, fileURLToPath(address));

		return path !== ".." && !path.startsWith(`..${sep}`) ? address : null;
	}

	return origin && address.origin === origin ? address : null;
};

const checkReader = (source, where, { publicDate, readerFindings }) => {
	try {
		return hasReviewQueryReader(source, { publicDate });
	} catch (error) {
		readerFindings.push(`${where}: ${error.message}`);

		return false;
	}
};

const checkPageDestinations = (
	attributes,
	where,
	{ base, build, origin, pageReviewParams, findings: pageFindings },
) => {
	for (const key of ["href", "action", "formaction"]) {
		if (!attributes[key]) continue;
		const address = resolveLocalDestination(attributes[key], {
			base,
			build,
			origin,
		});
		for (const param of new Set(address?.searchParams.keys())) {
			if (pageReviewParams.has(param))
				pageFindings.push(`${where}: review link uses ${param}`);
		}
	}
};

const checkPageScripts = (
	{ name, attributes, children },
	where,
	{ publicDate, findings: pageFindings },
) => {
	if (
		name === "script" &&
		!Object.hasOwn(attributes, "src") &&
		isExecutableScriptType(attributes.type?.trim() ?? "") &&
		children.some((node) =>
			checkReader(node.text, where, {
				publicDate,
				readerFindings: pageFindings,
			}),
		)
	) {
		pageFindings.push(`${where}: reads a review query`);
	}
	for (const [attribute, value] of Object.entries(attributes)) {
		if (
			EVENT_ATTRIBUTE_PREFIX.test(attribute) &&
			checkReader(value, where, { publicDate, readerFindings: pageFindings })
		) {
			pageFindings.push(`${where}: reads a review query`);
		}
	}
};

const checkPage = (
	file,
	{ html, build, reviewParams: pageReviewParams, publicDate },
) => {
	const findings = [];
	const nodes = [...elements(parseHtml(html))].filter(
		(node) => node.type === "element",
	);
	const canonical = nodes.find(
		(node) => node.name === "link" && node.attributes.rel === "canonical",
	)?.attributes.href;
	const baseHref = nodes.find(
		(node) => node.name === "base" && node.attributes.href,
	)?.attributes.href;
	const page = canonical
		? new URL(canonical, pathToFileURL(file))
		: pathToFileURL(file);
	const base = new URL(baseHref ?? page, page);
	const origin = HTTP_PROTOCOL.test(base.protocol) ? base.origin : null;
	const evidence = {
		base,
		build,
		origin,
		pageReviewParams,
		publicDate,
		findings,
	};

	for (const node of nodes) {
		const where = `${file}:${node.line}`;

		checkPageDestinations(node.attributes, where, evidence);
		checkPageScripts(node, where, evidence);
	}

	return findings;
};

const readQueryRegistries = (context, products, findings) => {
	const { root, discoveredProducts, hasPath, readFileText } = context;
	const { readDateParameters } = buildProductFeatureReader(
		root,
		PRODUCT_FEATURES,
		context,
	);
	const reviewParams = new Set();
	const registeredProducts = new Map();
	// Product boundaries do not exempt review keys from the publication check.
	for (const registryProduct of discoveredProducts) {
		const file = resolveSourceRecordPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				registryProduct,
				REPOSITORY_LAYOUT.pageRegistry,
			),
			hasPath,
		);
		if (!(products.includes(registryProduct) || hasPath(file))) continue;
		try {
			const registered = readRegisteredQueries(file, readFileText);
			const publicDate = readDateParameters(registryProduct);
			registeredProducts.set(registryProduct, { ...registered, publicDate });
			for (const param of [
				...registered.pageParameters,
				...registered.stateParameters,
			]) {
				if (!publicDate.includes(param)) reviewParams.add(param);
			}
		} catch (error) {
			findings.push(error.message);
		}
	}
	return { registeredProducts, reviewParams };
};

const findPublicationScopes = (
	{ products, build, registeredProducts },
	{ hasPath, hasBuiltFile, findings },
) => {
	const scopes = [];
	for (const product of products) {
		const folder = join(build, product);
		if (!hasPath(folder)) {
			findings.push(`${folder}: missing published product`);
			continue;
		}
		const registered = registeredProducts.get(product);
		if (!registered) continue;
		try {
			for (const page of new Set([
				product + SHARED_PATHS.homeAddressSuffix,
				...registered.pages,
			])) {
				const file = join(build, page);
				if (!hasBuiltFile(file))
					findings.push(`${file}: missing published page`);
			}
			scopes.push({ folder, publicDate: registered.publicDate });
		} catch (error) {
			findings.push(error.message);
		}
	}
	return scopes;
};

const PREPARED_TABLE =
	/No prepared table|MissingPreparedTable|releaseReview|review-(?:last-card|collect|ladder|flash)|shuffle-time|\bseed:["']seed["']/;
const checkScopeScripts = (
	{ folder, build, publicDate },
	{ listGeneratedFiles, readFileText, inspectedScripts, findings },
) => {
	let scripts = 0;
	const scriptFolders = [folder, join(build, COMMAND_PATHS.familyOutputFolder)];
	for (const relativeFolder of scriptFolders) {
		for (const file of listGeneratedFiles(relativeFolder, (name) =>
			JAVASCRIPT_EXTENSION.test(name),
		)) {
			if (inspectedScripts.has(file)) continue;
			inspectedScripts.add(file);
			scripts++;
			const source = readFileText(file);
			if (PREPARED_TABLE.test(source) || source.includes(REVIEW_RELEASE))
				findings.push(`${file}: contains a prepared table reader`);
			if (
				checkReader(source, file, {
					publicDate: file.startsWith(folder + sep) ? publicDate : undefined,
					readerFindings: findings,
				})
			) {
				findings.push(`${file}: reads a review query`);
			}
		}
	}
	return scripts;
};

const hasPublishedPage = (file) =>
	statSync(file, { throwIfNoEntry: false })?.isFile();

export const runReviewAddresses = (
	context,
	{ hasBuiltFile = hasPublishedPage } = {},
) => {
	const {
		root,
		selectedProduct,
		discoveredProducts,
		listGeneratedFiles,
		readFileText,
		hasPath,
		buildCheckReport,
	} = context;
	const products = selectedProduct ? [selectedProduct] : discoveredProducts;
	const build = join(root, REPOSITORY_LAYOUT.distributionFolder);
	const findings = [];
	const { registeredProducts, reviewParams } = readQueryRegistries(
		context,
		products,
		findings,
	);
	const scopes = findPublicationScopes(
		{ products, build, registeredProducts },
		{
			hasPath,
			hasBuiltFile,
			findings,
		},
	);
	const inspectedScripts = new Set();
	let pages = 0;
	let scripts = 0;
	for (const { folder, publicDate } of scopes) {
		for (const file of listGeneratedFiles(folder, (name) =>
			name.endsWith(".html"),
		)) {
			pages++;
			findings.push(
				...checkPage(file, {
					html: readFileText(file),
					build,
					reviewParams,
					publicDate,
				}),
			);
		}
		scripts += checkScopeScripts(
			{ folder, build, publicDate },
			{
				listGeneratedFiles,
				readFileText,
				inspectedScripts,
				findings,
			},
		);
	}
	return buildCheckReport("review-addresses", findings, [
		[pages, "published pages"],
		[scripts, "scripts"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runReviewAddresses(context));
}
