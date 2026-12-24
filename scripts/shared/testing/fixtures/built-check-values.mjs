import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { BUILT_EVIDENCE } from "../../../check/built-evidence/settings.mjs";
import { buildSettingsReader } from "./build-settings-reader.mjs";
import { buildRecordSourceValues } from "./record-source-values.mjs";

export const buildBuiltCheckValues = (
	files,
	{
		args = [],
		linkedPaths,
		includeSourceCounts = false,
		resolvePartSettings = (_root, settings) => settings,
	} = {},
) => {
	const selectedProduct = args.find((word) => !word.startsWith("--"));
	const { context, sources } = buildRecordSourceValues(files, selectedProduct, {
		linkedPaths,
		includeSourceCounts,
	});
	const readPolicy = (path) => {
		const file = context.resolveRelativePath(path);
		if (!Object.hasOwn(files, file))
			throw Object.assign(Error("Could not load " + file), {
				code: "MODULE_NOT_FOUND",
			});
		const value = files[file];
		return {
			default: typeof value === "string" ? readSourceRecord(value) : value,
		};
	};
	return {
		context: {
			...context,
			evidence: BUILT_EVIDENCE,
			builtFlags: {
				dry: args.includes("--dry"),
				reviewBuild: args.includes("--review-build"),
			},
			recordReaders: {
				sources,
				schemaCache: new Map(),
				readManifest: sources.readFile,
			},
			readDeliveryEntries: sources.entries,
		},
		readers: {
			readPolicy,
			readSettings: buildSettingsReader(context),
			resolvePartSettings,
		},
	};
};
