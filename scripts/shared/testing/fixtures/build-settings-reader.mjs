import { join } from "node:path";
import { validateSiteBuildSettings } from "../../../../src/shared/build/places.mjs";
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../config/repository-layout.mjs";

export const buildSettingsReader =
	({ hasPath, readFileText }) =>
	(...args) => {
		const [product, root, distributionFolder, requirements] = args;
		const { sourceFolder, dataFolder, pageRegistry, pageSettings } =
			REPOSITORY_LAYOUT;
		const folder = join(sourceFolder, product);
		const path = join(root, folder, pageSettings);
		const config = hasPath(path)
			? readSourceRecord(readFileText(path))
			: undefined;
		const registry = {
			// biome-ignore lint/style/useNamingConvention: Match the exported site registry field name.
			SOURCE_FOLDER: sourceFolder,
			// biome-ignore lint/style/useNamingConvention: Match the exported site registry field name.
			DATA_FOLDER: dataFolder,
			// biome-ignore lint/style/useNamingConvention: Match the exported site registry field name.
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
		return validateSiteBuildSettings(registry, {
			product,
			root,
			distributionFolder,
			requirements,
		});
	};
