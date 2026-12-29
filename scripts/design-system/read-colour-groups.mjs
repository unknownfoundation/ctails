import { readFileSync } from "node:fs";
import { COLOUR_LABELS } from "./menu-labels.mjs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { readSiteBuild } from "../../src/shared/build/places.mjs";
import { ROOT } from "../../src/shared/build/source-files.mjs";
import { BUNDLE_SETTINGS } from "../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { listStylesheetSourcePaths } from "../shared/delivery/build-stylesheet-bundle.mjs";
import { isTokenFile } from "../shared/repository/source-entries.mjs";

const requireModule = createRequire(import.meta.url);

const COLOUR_TYPE = "color";

const COMMENTS = /\/\*[\s\S]*?\*\//g;

const ALIAS = /^var\((--[\w-]+)\)$/;

const REFERENCE = /var\((--[\w-]+)\)/g;

const listSiteTokens = (site, modules) => {
	const siteFolder = `${REPOSITORY_LAYOUT.sourcePrefix}${site}/`;
	const siteSelector = `[data-product="${site}"]`;

	return modules.flatMap(({ path, items }) => {
		return items.flatMap(({ selector, media, tokens }) => {
			const isSiteToken =
				selector === siteSelector ||
				(selector === ":root" && path.startsWith(siteFolder));
			if (!isSiteToken || media) return [];

			return tokens.flatMap((token) => {
				// A record of screen conditions stands among the tokens without a name of its own.
				return token.name === undefined ? [] : [token];
			});
		});
	});
};

export const buildColourGroups = (site, modules, stylesheet) => {
	const siteTokens = listSiteTokens(site, modules);
	const tokensByName = new Map(siteTokens.map((token) => [token.name, token]));
	const isColour = ({ $type, $value }) => {
		if ($type === COLOUR_TYPE) return true;
		const aliased = tokensByName.get(ALIAS.exec($value)?.[1]);

		return aliased !== undefined && isColour(aliased);
	};
	const resolveValue = ({ $value }) =>
		$value.replaceAll(REFERENCE, (reference, name) =>
			tokensByName.has(name) ? resolveValue(tokensByName.get(name)) : reference,
		);
	const definitions = new Map();
	const recordDefinition = (name, value) => {
		if (!definitions.has(name)) definitions.set(name, []);
		definitions.get(name).push(value);
	};
	const used = new Set();
	const visitReferences = (source) => {
		for (const [, name] of source.matchAll(REFERENCE)) {
			if (used.has(name)) continue;
			used.add(name);
			for (const value of definitions.get(name) ?? []) visitReferences(value);
		}
	};
	const properties = stylesheet
		.replaceAll(COMMENTS, "")
		.replaceAll(/(--[\w-]+)\s*:\s*([^;}]+)/g, (_declaration, name, value) => {
			recordDefinition(name, value);
			return "";
		});
	for (const { items } of modules)
		for (const { selector, tokens = [] } of items) {
			if (
				selector?.includes("[data-product=") &&
				!selector.includes(`[data-product="${site}"]`)
			)
				continue;
			for (const token of tokens)
				if (token.$value && token.name)
					recordDefinition(token.name, token.$value);
		}
	visitReferences(properties);
	const coloursByGroup = new Map();
	let group = "Site colours";
	for (const token of [...tokensByName.values()].filter(isColour)) {
		const { name } = token;
		group = COLOUR_LABELS[name] ?? group;
		if (!used.has(name)) continue;
		coloursByGroup.set(group, [
			...(coloursByGroup.get(group) ?? []),
			{ name, value: resolveValue(token) },
		]);
	}

	return [...coloursByGroup].map(([title, colours]) => ({ title, colours }));
};

export const readColourGroups = (site) => {
	const { tokenSuffixes } = BUNDLE_SETTINGS;
	const { styles, screenStyles } = readSiteBuild(
		site,
		ROOT,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const paths = [styles.entry, ...Object.values(screenStyles ?? {})].flatMap(
		(entry) => listStylesheetSourcePaths(ROOT, entry, tokenSuffixes),
	);
	const modules = paths
		.filter((path) => isTokenFile(path, tokenSuffixes))
		.map((path) => ({
			path,
			items: requireModule(join(ROOT, path)).default.items,
		}));

	const stylesheet = paths
		.filter((path) => path.endsWith(".css"))
		.map((path) => readFileSync(join(ROOT, path), "utf8"))
		.join("\n");
	return buildColourGroups(site, modules, stylesheet);
};
