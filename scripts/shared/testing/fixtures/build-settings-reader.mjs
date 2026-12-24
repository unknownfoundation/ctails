import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import {
	readSiteBuildSettings,
	SITE_REGISTRY_PATH,
} from "../../../../src/shared/build/places.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../config/repository-layout.mjs";
import { buildTestScratch } from "../test-scratch.mjs";

export const buildSettingsReader =
	({ hasPath, readFileText }) =>
	({ product, root, distributionFolder, requirements }) => {
		const {
			sourceFolder,
			familyFolder,
			dataFolder,
			pageRegistry,
			pageSettings,
		} = REPOSITORY_LAYOUT;
		const folder = join(sourceFolder, product);
		const path = join(root, folder, pageSettings);
		const config = hasPath(path)
			? readSourceRecord(readFileText(path))
			: undefined;
		const registry = {
			SOURCE_FOLDER: sourceFolder,
			FAMILY_FOLDER: familyFolder,
			FAMILY_ENTRIES: {},
			DATA_FOLDER: dataFolder,
			SITES:
				config === undefined
					? {}
					: {
							[product]: {
								config,
								pageRegistry: resolveSourceRecordPath(
									join(folder, pageRegistry),
									(candidate) => hasPath(join(root, candidate)),
								),
								styles: config.styles,
								screenStyles: config.screenStyles,
								renderPages: () => undefined,
							},
						},
		};
		const scratch = buildTestScratch("settings-reader-");
		const file = join(scratch, SITE_REGISTRY_PATH);
		try {
			mkdirSync(dirname(file), { recursive: true });
			const code = Object.entries(registry).map(
				([name, value]) => `export const ${name} = ${JSON.stringify(value)};`,
			);
			code.push(
				`for (const registration of Object.values(SITES)) registration.renderPages = () => undefined;`,
			);
			writeFileSync(file, code.join("\n"));
			return readSiteBuildSettings({
				product,
				root: scratch,
				distributionFolder,
				requirements,
			});
		} finally {
			rmSync(scratch, { recursive: true, force: true });
		}
	};
