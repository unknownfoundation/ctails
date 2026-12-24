import { dirname, join } from "node:path";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	readSiteRegistry,
	readSiteBuild,
} from "../../../src/shared/build/places.mjs";
import {
	listStylesheetSourcePaths,
	buildStylesheetBundle,
	renderScreenStyles,
} from "../delivery/build-stylesheet-bundle.mjs";
import { BUNDLE_SETTINGS } from "../config/bundles.mjs";
import { isTokenFile } from "../repository/source-entries.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import {
	listTopLevelDelimiters,
	readCssWithoutComments,
	readDeclarations,
} from "../delivery/css-declarations.mjs";
import { LOCAL_COMPONENT_STYLES } from "./settings.mjs";

const SUPPORT_STYLES = new Set(["styles/reset.css", "styles/motion.css"]);

const FONT_FILE = "assets/fonts/fonts.css";

const ROOT_SELECTOR = /^(?:html|body|:root|\[data-product)/;

const PRODUCT_SELECTOR = /\[data-product=["']?([a-z]+)["']?\]/;

const DESCENDANT_SELECTOR = /\]\s+\S|:root\s+\S|body\s+\S|html\s+\S/;

const REMOTE_URL = /url\(\s*["']?(?:https?:|\/\/)/i;

const listFamilyStyles = (sources, family) =>
	sources
		.listRoleFiles(family)
		.map((path) => path.slice(family.length + 1))
		.filter(
			(path) =>
				path.endsWith(".css") &&
				!path.startsWith("assets/") &&
				!SUPPORT_STYLES.has(path),
		);

const readConditions = (sources, files) => {
	const conditions = new Map();
	for (const file of files) {
		const record = readSourceRecord(sources.read(file, "utf8"));
		if (Array.isArray(record)) {
			for (const { name, predicate } of record)
				if (name?.startsWith("condition-"))
					conditions.set(file + name, { name: `--${name}`, predicate, file });
			continue;
		}
		for (const { tokens = [] } of record.items ?? [])
			for (const token of tokens)
				if (token.name?.startsWith("--condition-"))
					conditions.set(file + token.name, {
						name: token.name,
						predicate: token.$value,
						file,
					});
	}
	return [...conditions.values()].sort((left, right) =>
		left.name.localeCompare(right.name, "en"),
	);
};

const embedFonts = (sources, family) => {
	const path = `${family}/${FONT_FILE}`;
	return sources
		.read(path, "utf8")
		.replace(
			/url\(\s*([^)"']+)\s*\)/g,
			(_match, address) =>
				`url("data:font/woff2;base64,${sources.read(join(dirname(path), address.trim())).toString("base64")}")`,
		);
};

const readRootTokens = (css, product) => {
	const tokens = new Map();
	for (const { property, value, selector } of readDeclarations(css)) {
		if (!property.startsWith("--")) continue;
		if (!ROOT_SELECTOR.test(selector)) continue;
		const namedProduct = PRODUCT_SELECTOR.exec(selector)?.[1];
		if (namedProduct && namedProduct !== product) continue;
		// Product-local rules that name another descendant do not set a root token.
		if (DESCENDANT_SELECTOR.test(selector)) continue;
		tokens.set(property, value);
	}
	return tokens;
};

// Operate on rule headers only. A pseudo-class can also occur in an authored
// string or in an embedded SVG and must keep its meaning there.
export const renderStaticSelectors = (css) => {
	const bare = readCssWithoutComments(css);
	let previous = 0;
	let result = "";
	for (const offset of listTopLevelDelimiters(bare, "{};")) {
		const part = bare.slice(previous, offset);
		const delimiter = bare[offset];
		result +=
			delimiter === "{" && !part.trimStart().startsWith("@")
				? part.replace(
						/:(hover|focus-visible|focus|active)(?![\w-])/g,
						(_match, state) =>
							`.specimen-${state === "focus-visible" ? "focus" : state}`,
					)
				: part;
		result += delimiter;
		previous = offset + 1;
	}
	return result + bare.slice(previous);
};

export const readDesignSystemStyles = async (root) => {
	const sources = buildSourceFileReader(root);
	const { SITES, FAMILY_FOLDER, SOURCE_FOLDER } = readSiteRegistry(root);
	const files = listFamilyStyles(sources, FAMILY_FOLDER);
	const familyStyles = Object.fromEntries(
		files.map((file) => [
			file,
			sources.read(`${FAMILY_FOLDER}/${file}`, "utf8"),
		]),
	);
	const conditionFiles = sources
		.listRoleFiles(SOURCE_FOLDER)
		.filter(
			(file) =>
				isTokenFile(file, BUNDLE_SETTINGS.tokenSuffixes) ||
				file.endsWith("/config/conditions.mjs"),
		);
	const conditions = readConditions(sources, conditionFiles);
	const fonts = embedFonts(sources, FAMILY_FOLDER);
	const products = [];
	for (const product of Object.keys(SITES)) {
		const registration = readSiteBuild(product, root, "dist");
		const { styles, screenStyles } = registration;
		const paths = [styles.entry, ...Object.values(screenStyles ?? {})].flatMap(
			(entry) =>
				listStylesheetSourcePaths(root, entry, BUNDLE_SETTINGS.tokenSuffixes),
		);
		const { css } = await buildStylesheetBundle(root, styles.entry, {
			layer: styles.layer,
			stylesheetOptions: { registerLayer: true, bundle: BUNDLE_SETTINGS },
		});
		const screens = await renderScreenStyles(
			registration,
			root,
			BUNDLE_SETTINGS,
		);
		const shipped = css + screens.map(([, style]) => style).join("\n");
		const tokens = readRootTokens(shipped, product);
		const local = LOCAL_COMPONENT_STYLES[product] ?? {};
		const missing = files.filter(
			(file) =>
				!(
					paths.includes(`${FAMILY_FOLDER}/${file}`) ||
					(local[file] &&
						paths.includes(`${SOURCE_FOLDER}/${product}/${local[file]}`))
				),
		);
		if (REMOTE_URL.test(shipped))
			throw new Error(
				`${product}: design system stylesheet loads a remote resource`,
			);
		products.push({
			product,
			css: renderStaticSelectors(shipped),
			tokens,
			missing,
			siteStyles: paths
				.filter(
					(path) =>
						path.startsWith(`${SOURCE_FOLDER}/${product}/`) &&
						path.endsWith(".css"),
				)
				.map((path) => ({ path, css: sources.read(path, "utf8") })),
		});
	}
	return { familyStyles, conditions, fonts, products };
};
