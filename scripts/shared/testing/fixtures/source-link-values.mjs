import assert from "node:assert/strict";
import { resolve } from "node:path";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { renderNamedSourceLink } from "../../../../src/shared/sources/source-links.mjs";
import { resolveSourcePageAddress } from "../../../../src/shared/sources/source-addresses.mjs";
import { BUILT_EVIDENCE } from "../../../check/built-evidence/settings.mjs";
import { runSourceLinks } from "../../../check/source-links/source-links.mjs";
import { buildSettingsReader } from "./build-settings-reader.mjs";
import { buildCheckValues } from "./check-values.mjs";

export const PAGE = "dist/cloudballoon/index.html";

export const SCRIPT = "dist/cloudballoon/page.js";

export const EXCEPTIONS =
	"scripts/check/source-links/source-link-exceptions.mjs";

export const aws = "https://docs.aws.amazon.com/storage/";

export const away = "../cloudsoup/storage/index.html";

export const safe = 'target="_blank" rel="noopener noreferrer"';

const readExceptions = (files) => {
	if (!Object.hasOwn(files, EXCEPTIONS))
		return {
			file: EXCEPTIONS,
			problem: { missing: true, reason: "missing exception ledger" },
		};
	const raw = files[EXCEPTIONS];
	return {
		file: EXCEPTIONS,
		value: typeof raw === "string" ? JSON.parse(raw) : raw,
	};
};

export const buildMarkedLink = (address, name) =>
	renderNamedSourceLink({
		address: resolveSourcePageAddress(address),
		source: { address, name },
		word: () => "(opens a new tab)",
		escape: formatHtmlText,
	});

export const approved = buildMarkedLink(aws, "Storage guide");

export const sourceLinkPolicy = {
	...BUILT_EVIDENCE.sourceLinks,
	newTab: "(opens a new tab)",
};

const CLEAN_FINDING_COUNT = /0 findings$/;

export const inspectSourceLinks = async (
	files,
	{ args = [], ...readers } = {},
) => {
	const selectedProduct = args.find((word) => !word.startsWith("--"));
	const assembly = args.find((word) => word.startsWith("--assembled="));
	const context = {
		...buildCheckValues(files, selectedProduct),
		evidence: { ...BUILT_EVIDENCE, sourceLinks: sourceLinkPolicy },
	};
	const report = await runSourceLinks(context, {
		args,
		assembled:
			assembly && resolve(context.root, assembly.slice("--assembled=".length)),
		readSettings: buildSettingsReader(context),
		readExceptions: () => readExceptions(files),
		readRepositoryRoot: (root) => root,
		...readers,
	});
	return { ...report, last: report.lines.at(-1), stderr: "" };
};

export const sourceLinkReport = async (files, allowed = []) => {
	const report = inspectSourceLinks({ [EXCEPTIONS]: allowed, ...files });
	await assert.doesNotReject(report);
	return report;
};

export const readSourceScript = (script) =>
	sourceLinkReport({ [PAGE]: approved, [SCRIPT]: script });

export const checkNoScriptFindings = async (statements) => {
	const { lines, code, stderr, last } = await readSourceScript(
		statements.join("\n"),
	);

	assert.deepEqual(lines.slice(0, -1), []);
	assert.equal(code, 0, stderr);
	assert.match(last, CLEAN_FINDING_COUNT);
};
