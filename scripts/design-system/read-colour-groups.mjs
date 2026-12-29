// A site's colours stand under the comments of its own token modules, in the order its stylesheet reads them.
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

const ALIAS = /^var\((--[\w-]+)\)$/;

const REFERENCE = /var\((--[\w-]+)\)/g;

const LEADING_RULE = /^-+\s*/;

const CLAUSE_END = /[:;,(.]/;

const formatGroupTitle = (comment) => {
	const [clause] = comment.replace(LEADING_RULE, "").split(CLAUSE_END);

	return clause.charAt(0).toUpperCase() + clause.slice(1).trimEnd();
};

const listSiteTokens = (site, modules) => {
	const siteFolder = `${REPOSITORY_LAYOUT.sourcePrefix}${site}/`;
	const siteSelector = `[data-product="${site}"]`;

	return modules.flatMap(({ path, items }) => {
		let group;
		return items.flatMap(({ $comment, selector, media, tokens }) => {
			if ($comment !== undefined) group = formatGroupTitle($comment);
			const isSiteToken =
				selector === siteSelector ||
				(selector === ":root" && path.startsWith(siteFolder));
			if (!isSiteToken || media) return [];

			return tokens.flatMap((token) => {
				if (token.$comment !== undefined)
					group = formatGroupTitle(token.$comment);
				// A record of screen conditions stands among the tokens without a name of its own.
				return token.name === undefined ? [] : [{ ...token, group }];
			});
		});
	});
};

export const buildColourGroups = (site, modules) => {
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
	const coloursByGroup = new Map();
	for (const token of [...tokensByName.values()].filter(isColour)) {
		const { name, group } = token;
		coloursByGroup.set(group, [
			...(coloursByGroup.get(group) ?? []),
			{ name, value: resolveValue(token) },
		]);
	}

	return [...coloursByGroup].map(([title, colours]) => ({ title, colours }));
};

export const readColourGroups = (site) => {
	const { tokenSuffixes } = BUNDLE_SETTINGS;
	const { entry } = readSiteBuild(
		site,
		ROOT,
		REPOSITORY_LAYOUT.distributionFolder,
	).styles;
	const modules = listStylesheetSourcePaths(ROOT, entry, tokenSuffixes)
		.filter((path) => isTokenFile(path, tokenSuffixes))
		.map((path) => ({
			path,
			items: requireModule(join(ROOT, path)).default.items,
		}));

	return buildColourGroups(site, modules);
};
