// Builds a scratch site with marked locale words so checks can find text with no locale source.
import { spawnSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import {
	readPageSettings,
	readSiteBuildLayout,
} from "../../../src/shared/build/places.mjs";
import { copyBuildInputs } from "../../shared/repository/copy-build-inputs.mjs";
import { resolveScratchParent } from "../../shared/repository/repository-scratch.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { buildReviewEnvironment } from "../../../src/shared/build/review-addresses.mjs";
import { resolvePseudoLocale } from "./write-pseudo-locale.mjs";
import {
	isSourceRecordFile,
	readSourceRecord,
	renderSourceRecord,
	resolveProductRecordPath,
} from "../../../src/shared/build/source-record.mjs";

const ERROR_CLASS_PREFIX = /^\w*Error:/;

const openPseudoScratch = (root, settings) => {
	return realpathSync(
		mkdtempSync(
			join(
				resolveScratchParent(root, settings.scratch),
				settings.scratchPrefix,
			),
		),
	);
};

const closePseudoScratch = (scratch) =>
	rmSync(scratch, { recursive: true, force: true });

const runPseudoBuild = (scratch, settings, { product, reviewAddresses }) =>
	spawnSync(process.execPath, [join(scratch, settings.command), product], {
		cwd: scratch,
		encoding: "utf8",
		env: buildReviewEnvironment(process.env, { reviewAddresses }),
	});

export const buildPseudoLocaleTree = (
	{
		root,
		site: product,
		settings,
		buildSettings,
		reorder = true,
		reviewAddresses = false,
		onLocales = () => undefined,
	},
	{
		openScratch = openPseudoScratch,
		closeScratch = closePseudoScratch,
		readSources = buildSourceFileReader,
		readLayout = readSiteBuildLayout,
		copyInputs = copyBuildInputs,
		hasPath = existsSync,
		writeFile = writeFileSync,
		runBuild = runPseudoBuild,
		readSettings = readPageSettings,
	} = {},
) => {
	const scratch = openScratch(root, settings);
	const stopResource = () => closeScratch(scratch);

	try {
		const sources = readSources(root);
		const layout = readLayout(root);
		const { sourceFolder, familyFolder } = layout;
		copyInputs({
			root,
			scratch,
			sources,
			layout,
			excludedFile: settings.budgetFile,
		});
		const copiedSources = readSources(scratch);
		// Pseudo-marked words never ship, so their bytes must not prevent the locale check from reading them.
		if (hasPath(join(root, settings.budgetFile)))
			writeFile(
				join(scratch, settings.budgetFile),
				`export default ${JSON.stringify(settings.budgets)};\n`,
			);
		const sharedLocales = join(scratch, familyFolder, settings.localeFolder);
		const productSourceFolder = join(sourceFolder, product);
		const own = join(scratch, productSourceFolder, settings.localeFolder);
		// Name suggestions are factual values with their own length and uniqueness rules.
		const nameSuggestions =
			product === "cloudforest"
				? resolveProductRecordPath(product, "setup/names.json", {
						exists: copiedSources.exists,
					})
				: undefined;
		let files = 0;
		for (const folder of [sharedLocales, own]) {
			const inputs = copiedSources
				.list(folder)
				.filter(
					(file) => isSourceRecordFile(file) && !file.endsWith(".schema.json"),
				);
			if (!inputs.length)
				throw new Error(`${relative(scratch, folder)}: no locale files`);
			for (const file of inputs) {
				if (file === nameSuggestions) continue;
				const value = resolvePseudoLocale(
					readSourceRecord(copiedSources.readFile(file, "utf8")),
					file,
					{ reorder, familyAbout: settings.familyAbout },
				);
				sources.recordRead(file);
				writeFile(
					copiedSources.locate(file),
					file.endsWith(".mjs")
						? renderSourceRecord(value)
						: JSON.stringify(value),
				);
				files++;
			}
		}
		onLocales(files);
		const build = runBuild(scratch, settings, { product, reviewAddresses });
		if (build.error) throw build.error;
		if (build.status !== 0) {
			const lines = (build.stderr.trim() || build.stdout.trim())
				.replaceAll(`${scratch}/`, "")
				.replaceAll("file://", "")
				.split("\n");
			const reason = [
				...new Set(
					[
						lines[0],
						lines.find((line) => ERROR_CLASS_PREFIX.test(line)),
					].filter(Boolean),
				),
			].join(" ");
			throw new Error(
				`pseudo build exited ${build.status ?? build.signal} after substituting ${files} locale files: ${reason}`,
			);
		}
		const dist = join(scratch, settings.output);
		if (!hasPath(join(dist, product)))
			throw new Error("the build wrote no dist");
		const config = join(productSourceFolder, settings.pageSettings);
		sources.recordRead(config);

		return {
			root: scratch,
			dist,
			build: buildSettings ?? readSettings(config, root, settings.output),
			close: stopResource,
		};
	} catch (error) {
		stopResource();
		throw error;
	}
};
