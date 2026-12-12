// Run the normal entry in an independent copy, starting with an empty output folder.
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import {
	readPageSettings,
	readSiteRegistry,
	resolveScratchParent,
	SITE_REGISTRY_PATH,
} from "../../build/places.mjs";
import { openSourceFiles } from "../../repository/source-files.mjs";
import { reviewBuildEnvironment } from "../../build/review-addresses.mjs";
import { pseudoLocale } from "./locale.mjs";

export function openPseudoBuild({
	root,
	site,
	reorder = true,
	reviewAddresses = false,
	onLocales = () => {},
}) {
	const scratch = realpathSync(
		mkdtempSync(join(resolveScratchParent(root), "pseudo-locale-")),
	);
	const close = () => rmSync(scratch, { recursive: true, force: true });
	try {
		const sources = openSourceFiles(root);
		const {
			SITES: sites,
			SOURCE_FOLDER: sourceFolder,
			FAMILY_FOLDER: familyFolder,
			DATA_FOLDER: dataFolder,
		} = readSiteRegistry(root);
		function copySourceFolder(folder) {
			if (!sources.hasDirectory(folder)) {
				cpSync(sources.resolvePhysicalFile(folder), join(scratch, folder), {
					recursive: true,
					dereference: true,
				});
				return;
			}
			mkdirSync(join(scratch, folder), { recursive: true });
			for (const entry of sources.entries(folder)) {
				const logical = join(folder, entry.name);
				if (entry.isDirectory()) {
					copySourceFolder(logical);
				} else {
					const physical = sources.resolvePhysicalFile(logical);
					const destination = join(scratch, relative(root, physical));
					mkdirSync(dirname(destination), { recursive: true });
					cpSync(physical, destination, { recursive: true, dereference: true });
				}
			}
		}
		for (const folder of [
			familyFolder,
			...Object.keys(sites).map((app) => join(sourceFolder, app)),
			dataFolder,
		]) {
			if (sources.hasDirectory(folder)) copySourceFolder(folder);
		}
		for (const input of [
			SITE_REGISTRY_PATH,
			"scripts",
			"package.json",
			"LICENSE",
			"LICENSE-CONTENT",
		]) {
			cpSync(join(root, input), join(scratch, input), {
				recursive: true,
				dereference: true,
			});
		}
		const copiedSources = openSourceFiles(scratch);
		// Pseudo-marked words never ship, so their bytes must not prevent the locale check from reading them.
		const budgetFile = join(scratch, "scripts/check/weight/budgets.json");
		if (existsSync(budgetFile))
			writeFileSync(
				budgetFile,
				JSON.stringify({ default: Number.MAX_SAFE_INTEGER, sites: {} }),
			);
		const sharedLocales = join(scratch, familyFolder, "locales");
		const app = join(sourceFolder, site);
		const own = join(scratch, app, "locales");
		const locales = [own];
		let files = 0;
		for (const dir of [sharedLocales, ...locales]) {
			const inputs = copiedSources
				.list(dir)
				.filter((file) => file.endsWith(".json"));
			if (!inputs.length)
				throw new Error(relative(scratch, dir) + ": no locale files");
			for (const file of inputs) {
				const value = pseudoLocale(
					JSON.parse(copiedSources.readFile(file, "utf8")),
					file,
					reorder,
					site,
				);
				sources.recordRead(file);
				writeFileSync(copiedSources.locate(file), JSON.stringify(value));
				files++;
			}
		}
		onLocales(files);
		const build = spawnSync(
			process.execPath,
			[join(scratch, "scripts/build/build.mjs"), site],
			{
				cwd: scratch,
				encoding: "utf8",
				env: reviewBuildEnvironment(process.env, { reviewAddresses }),
			},
		);
		if (build.error) throw build.error;
		if (build.status !== 0) {
			const lines = (build.stderr.trim() || build.stdout.trim())
				.replaceAll(scratch + "/", "")
				.replaceAll("file://", "")
				.split("\n");
			const reason = [
				...new Set(
					[lines[0], lines.find((line) => /^\w*Error:/.test(line))].filter(
						Boolean,
					),
				),
			].join(" ");
			throw new Error(
				`pseudo build exited ${build.status ?? build.signal} after substituting ${files} locale files: ${reason}`,
			);
		}
		const dist = join(scratch, "dist");
		if (!existsSync(join(dist, site)))
			throw new Error("the build wrote no dist");
		const config = join(app, "pages/config.mjs");
		sources.recordRead(config);
		return {
			root: scratch,
			dist,
			build: readPageSettings(config, scratch),
			close,
		};
	} catch (error) {
		close();
		throw error;
	}
}

export function withPseudoBuild(options, inspect) {
	const built = openPseudoBuild(options);
	try {
		return inspect(built);
	} finally {
		built.close();
	}
}
