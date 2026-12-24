// Scratch trees supply their own check input registries.
import { buildTestScratch } from "../test-scratch.mjs";
import { renderSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { writeFixtureSiteRegistry } from "../site-registry.mjs";
import {
	copyFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	writeFileSync,
	rmSync,
	utimesSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const CHECK_CONFIG_MODULE_PATH =
	/^scripts\/(?:check\/[^/]+|shared\/config)\/[^/]+\.mjs$/;
const CHECK_SOURCE_FILE_COUNT =
	/^([a-z-]+: .*, \d+ findings?(?: in [^,]+)?), (\d+) source files$/;

const CHECKS = fileURLToPath(new URL("../../../check/", import.meta.url));
const JSON_INDENT = 2;
const trees = [];

// A planted built check can exercise discovery alongside empty law settings.
const BUILT_CHECK_FILES = {
	texts: { "texts/settings.mjs": [] },
	"closed-words": { "closed-words/settings.mjs": {} },
	notices: { "notices/page-notice-scope.mjs": [] },
	laws: { "laws/settings.mjs": [] },
};

const buildSettingsSource = (value) => {
	const code =
		typeof value === "string"
			? value
			: JSON.stringify(value, null, JSON_INDENT);

	return `export default ${code};\n`;
};

export const buildPageSettingsSource = (content) => {
	const code = typeof content === "string" ? content : JSON.stringify(content);

	return `export const PAGE_CONFIG = ${code};\n`;
};

const write = (root, path, content) => {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	const renderFixtureSource = () => {
		if (path.endsWith("/build/config.mjs")) {
			return buildPageSettingsSource(content);
		}
		if (
			(path.includes("/locales/") ||
				path.endsWith(".tokens.mjs") ||
				path.endsWith("/styles/tokens.mjs") ||
				path.endsWith("/config/robots-agents.mjs")) &&
			path.endsWith(".mjs") &&
			typeof content !== "string"
		) {
			return renderSourceRecord(content, JSON_INDENT);
		}
		if (
			CHECK_CONFIG_MODULE_PATH.test(path) &&
			(typeof content !== "string" ||
				content.startsWith("[") ||
				content.startsWith("{"))
		) {
			return buildSettingsSource(content);
		}
		if (typeof content === "string") {
			return content;
		}
		return `${JSON.stringify(content, null, JSON_INDENT)}\n`;
	};
	writeFileSync(join(root, path), renderFixtureSource());
};

export const buildCheckFixtureTree = (files = {}) => {
	const root = buildTestScratch("check-test-");

	trees.push(root);
	mkdirSync(join(root, "src"), { recursive: true });
	for (const [path, content] of Object.entries(files))
		write(root, path, content);
	if (
		Object.hasOwn(files, "scripts/shared/testing/roots.mjs") ||
		Object.hasOwn(files, "scripts/shared/testing/build-reference.mjs")
	)
		writeSourceFiles(root);

	return root;
};

// Copy source readers and browser graph support from the same tree.
export const writeSourceFiles = (root, { timestamp } = {}) => {
	writeFixtureSiteRegistry(root);
	for (const path of [
		"src/shared/build/source-files.mjs",
		"src/shared/build/source-record.mjs",
		"src/shared/build/read-page-registry.mjs",
		"src/shared/build/is-record.mjs",
		"src/shared/build/places.mjs",
		"src/shared/build/site-build-description.mjs",
		"src/shared/compare-text.mjs",
		"src/shared/build/resolve-parts.mjs",
		"src/shared/build/select-held-records.mjs",
		"src/shared/build/schema.mjs",
		"src/shared/build/read-value-kind.mjs",
		"src/shared/build/review-addresses.mjs",
		"scripts/shared/browser-bundles/list-syntax-nodes.mjs",
		"scripts/shared/repository/product-discovery.mjs",
		"scripts/shared/repository/test-discovery.mjs",
		"scripts/shared/repository/acceptance-step-plan.mjs",
		"scripts/shared/repository/source-entries.mjs",
		"scripts/shared/repository/list-check-entries.mjs",
		"scripts/shared/repository/calculate-text-order.mjs",
		"scripts/shared/repository/output-lines.mjs",
		"scripts/shared/repository/command-metadata.mjs",
		"scripts/shared/config/check-catalogue.mjs",
		"scripts/shared/config/check-context.mjs",
		"scripts/shared/config/runner-paths.mjs",
		"scripts/shared/config/check-reader.mjs",
		"scripts/shared/config/product-discovery.mjs",
		"scripts/shared/config/repository-scratch.mjs",
		"scripts/shared/config/report-folders.mjs",
		"scripts/shared/config/repository-layout.mjs",
		"scripts/shared/config/asset-paths.mjs",
		"scripts/shared/config/part-delivery.mjs",
		"scripts/shared/delivery/script-addresses.mjs",
		"scripts/shared/delivery/page-resources.mjs",
		"scripts/shared/config/bundles.mjs",
		"scripts/shared/config/delivery-support.mjs",
		"scripts/shared/config/product-features.mjs",
		"scripts/check/check-policies/read-check-policy.mjs",
		"scripts/check/areas/settings.mjs",
		"scripts/check/product-records/settings.mjs",
		"scripts/shared/repository/build-check-file-reader.mjs",
		"scripts/shared/repository/build-check-context.mjs",
		"scripts/shared/repository/build-product-feature-reader.mjs",
		"scripts/shared/repository/repository-scratch.mjs",
		"scripts/shared/repository/report-run.mjs",
	]) {
		const destination = join(root, path);
		mkdirSync(dirname(destination), { recursive: true });
		copyFileSync(new URL(`../../../../${path}`, import.meta.url), destination);
		if (timestamp) utimesSync(destination, timestamp, timestamp);
	}
};

export const writeBuildFixtureTools = (root) => {
	for (const path of [
		"scripts",
		"src/shared/build",
		"src/shared/compare-text.mjs",
	]) {
		cpSync(new URL(`../../../../${path}`, import.meta.url), join(root, path), {
			recursive: true,
		});
	}
};

export const buildOfflineNpmEnvironment = (environment = process.env) => {
	return {
		...environment,
		npm_config_offline: "true",
		npm_config_update_notifier: "false",
	};
};

// Measure the source population independently of the check’s finding and unit counts.
const readCheckOutput = (stdout) => {
	let sourceFiles;
	const lines = stdout
		.split("\n")
		.filter(Boolean)
		.map((line) =>
			line.replace(CHECK_SOURCE_FILE_COUNT, (_, summary, count) => {
				sourceFiles = Number(count);

				return summary;
			}),
		);

	return { lines, last: lines.at(-1) ?? "", sourceFiles };
};

// Supply ordinary check defaults unless the fixture is testing missing policy inputs.
export const runCheck = (
	check,
	root,
	{ args = [], checkOptions: { defaults = true, timeout } = {} } = {},
) => {
	writeFixtureSiteRegistry(root, { onlyWithPageSettings: check !== "robots" });
	for (const [name, content] of Object.entries(
		defaults ? (BUILT_CHECK_FILES[check] ?? {}) : {},
	)) {
		const path = `scripts/check/${name}`;
		if (!existsSync(join(root, path))) write(root, path, content);
	}

	const relativeCheck = readdirSync(CHECKS, { recursive: true }).find(
		(file) => file.endsWith(`/${check}.mjs`) && !file.startsWith("config/"),
	);
	const path = join(CHECKS, relativeCheck ?? `${check}.mjs`);
	const run = spawnSync(process.execPath, [path, `--root=${root}`, ...args], {
		encoding: "utf8",
		timeout,
	});

	if (run.error) throw run.error;

	return {
		code: run.status,
		...readCheckOutput(run.stdout),
		stderr: run.stderr,
	};
};

export const stopFixtureTrees = () => {
	for (const root of trees.splice(0))
		rmSync(root, { recursive: true, force: true });
};
