// Missing icon assets fail the build so every entry draws the artwork its record names.
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { basename, join } from "node:path";
import {
	requireServiceIconAsset,
	serviceIconFile,
} from "../../../shared/build/service-icon.mjs";
import {
	AWS_ICON_ASSET_DIRECTORY,
	AWS_ICON_SUBDIRECTORY,
	ICON_ASSET_DIRECTORY,
} from "../../../shared/consts/icon-paths.mjs";
import { entryIconFiles } from "./page-settings.mjs";
import { readFamilySourcePath } from "../../../shared/build/places.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { ICON_PACKAGE } from "../../consts/register-vocabulary.mjs";
import { SOURCE_ROOT } from "../paths.mjs";

const packageFolder = join(readFamilySourcePath(), AWS_ICON_ASSET_DIRECTORY);

const FILE_ENDING = ".svg";

const listSharedIconFiles = () => {
	return new Set(
		buildSourceFileReader()
			.list(join(readFamilySourcePath(), ICON_ASSET_DIRECTORY))
			.filter((file) => file.endsWith(FILE_ENDING))
			.map((file) => basename(file)),
	);
};

const resolveEntryIcon = (registerEntry, files) => {
	const { icon } = registerEntry;
	if (icon === null) return null;
	const file =
		icon.kind === ICON_PACKAGE
			? icon.file
			: (entryIconFiles[icon.value] ?? icon.value);
	if (serviceIconFile.test(file)) {
		requireServiceIconAsset(
			SOURCE_ROOT,
			{ id: registerEntry.id, file },
			packageFolder,
		);
		return `${AWS_ICON_SUBDIRECTORY}/${file}`;
	}
	if (!files.has(file))
		writeBuildProblem(`${registerEntry.id}: missing shared icon ${file}`);
	return file;
};

// A row without artwork uses a letter tile.
const resolveEntryIcons = (registerEntries) => {
	const files = listSharedIconFiles();
	return new Map(
		registerEntries
			.map((entry) => [entry.id, resolveEntryIcon(entry, files)])
			.filter(([, icon]) => icon),
	);
};

export { resolveEntryIcons };
