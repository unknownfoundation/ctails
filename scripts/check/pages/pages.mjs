// Page parameters need a declared state so every advertised address has a reader-facing meaning.
// Usage: [<site>] [--root=<folder>]

import { join } from "node:path";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { resolveSourceRecordPath } from "../../../src/shared/build/source-record.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";

const readRegistry = (
	file,
	{ resolveRelativePath, readFileText },
	findings,
) => {
	const where = resolveRelativePath(file);
	let listing;

	try {
		listing = readPageRegistry(file, readFileText);
	} catch (error) {
		const problem =
			error instanceof SyntaxError
				? `invalid JSON (${error.message})`
				: `cannot read registry (${error.code ?? error.message})`;
		findings.push(`${where}: ${problem}`);

		return;
	}
	if (!isRecord(listing)) findings.push(`${where}: must be an object`);
	else if (!isRecord(listing.pages))
		findings.push(`${where}: pages must be an object`);
	else if (!Array.isArray(listing.states))
		findings.push(`${where}: states must be an array`);
	else return listing;
};

const readPageDeclarations = (registeredPages, where, findings) => {
	const pageCountsByKind = new Map(
		registeredPages.map(([path]) => [
			path,
			{
				declarations: new Map(),
				usedParameters: new Set(),
			},
		]),
	);
	for (const [path, page] of registeredPages) {
		const at = `${where}: pages[${JSON.stringify(path)}]`;
		if (!isRecord(page)) findings.push(`${at} must be an object`);
		else if (page.params !== undefined && !isRecord(page.params))
			findings.push(`${at}.params must be an object`);
		else pageCountsByKind.get(path).params = page.params ?? {};
	}
	return pageCountsByKind;
};

const checkPageStates = (states, pageCountsByKind, { where, findings }) => {
	for (const [index, row] of states.entries()) {
		const at = `${where}: states[${index}]`;
		if (!isRecord(row)) {
			findings.push(`${at} must be an object`);
			continue;
		}
		const { page, state, shows } = row;
		if (typeof page !== "string" || !page.trim()) {
			findings.push(`${at} page must be a nonempty string`);
			continue;
		}
		if (typeof state !== "string") {
			findings.push(`${at} state must be a string`);
			continue;
		}
		const observed = pageCountsByKind.get(page);
		if (!observed) {
			findings.push(
				`${where}: a state on a page the registry does not describe: ${page}`,
			);
			continue;
		}
		const first = observed.declarations.get(state);
		if (first === undefined) observed.declarations.set(state, index);
		else
			findings.push(
				`${where}: ${page}${state} declared in states[${first}] and states[${index}]`,
			);
		for (const parameter of new URLSearchParams(state.split("#")[0]).keys()) {
			observed.usedParameters.add(parameter);
			if (observed.params && !Object.hasOwn(observed.params, parameter)) {
				findings.push(
					`${where}: the state "${state}" uses "${parameter}", which the page does not describe`,
				);
			}
		}
		if (typeof shows !== "string" || !shows.trim())
			findings.push(
				`${where}: the state "${state}" does not say what it shows`,
			);
	}
};

const checkPageParameters = (pageCountsByKind, where, findings) => {
	for (const [
		path,
		{ declarations, usedParameters, params },
	] of pageCountsByKind) {
		if (!declarations.size)
			findings.push(`${where}: the page ${path} has no state`);
		for (const parameter of Object.keys(params ?? {})) {
			if (!usedParameters.has(parameter)) {
				findings.push(
					`${where}: the page ${path} describes "${parameter}", and none of its states uses it`,
				);
			}
		}
	}
};

export const runPages = (context) => {
	const {
		root,
		selectedProducts,
		hasPath,
		resolveRelativePath,
		buildCheckReport,
	} = context;
	const findings = [];
	let statesRead = 0;
	let pagesRead = 0;
	for (const product of selectedProducts) {
		const file = resolveSourceRecordPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.pageRegistry,
			),
			hasPath,
		);
		if (!hasPath(file)) {
			findings.push(`src/${product}: no registry of pages (page-registry.mjs)`);
			continue;
		}
		const listing = readRegistry(file, context, findings);
		if (!listing) continue;
		const { pages, states } = listing;
		const where = resolveRelativePath(file);
		const registeredPages = Object.entries(pages);
		if (!registeredPages.length)
			findings.push(`${where}: registry has no pages`);
		if (!states.length) findings.push(`${where}: registry has no states`);
		statesRead += states.length;
		pagesRead += registeredPages.length;
		const pageCountsByKind = readPageDeclarations(
			registeredPages,
			where,
			findings,
		);
		checkPageStates(states, pageCountsByKind, { where, findings });
		checkPageParameters(pageCountsByKind, where, findings);
	}
	return buildCheckReport("pages", findings, [
		[statesRead, "states", "no page-registry.mjs holds a state"],
		[pagesRead, "pages", "no page-registry.mjs describes a page"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runPages(context));
}
