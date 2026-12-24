// Missing icon assets fail the build so every entry draws the artwork its record names.
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { basename, join } from "node:path";
import { serviceIconFile } from "../../../shared/build/service-icon.mjs";
import { entryIconFiles } from "./page-settings.mjs";
import { FAMILY_SOURCE_PATH } from "../paths.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { ICON_PACKAGE } from "../../consts/register-vocabulary.mjs";

const packageFolder = join(FAMILY_SOURCE_PATH, "assets", "icons", "aws");
const FILE_ENDING = ".svg";
// "Amazon" and "AWS" are not a name's first letter, as in Cloud Soup
const nameLead = /^(?:Amazon|AWS)\s+/;
const letter = /[A-Za-z0-9]/;
function resolveServiceInitial(name) {
	const match = letter.exec(name.replace(nameLead, ""));
	return match ? match[0].toUpperCase() : "";
}

function listSharedIconFiles() {
	return new Set(
		buildSourceFileReader()
			.list(join(FAMILY_SOURCE_PATH, "assets", "icons"))
			.filter((file) => file.endsWith(FILE_ENDING))
			.map((file) => basename(file)),
	);
}

function resolveEntryIcon(registerEntry, files) {
	const { icon } = registerEntry;
	if (icon === null) return null;
	const file =
		icon.kind === ICON_PACKAGE
			? icon.file
			: (entryIconFiles[icon.value] ?? icon.value);
	if (serviceIconFile.test(file)) {
		if (!buildSourceFileReader().exists(join(packageFolder, file)))
			writeBuildProblem(
				`AWS icon package: ${registerEntry.id} takes ${file}, which the family’s AWS icons lack`,
			);
		return `aws/${file}`;
	}
	if (!files.has(file))
		writeBuildProblem(`${registerEntry.id}: missing shared icon ${file}`);
	return file;
}

// A row without artwork uses a letter tile.
function resolveEntryIcons(registerEntries) {
	const files = listSharedIconFiles();
	return new Map(
		registerEntries
			.map((entry) => [entry.id, resolveEntryIcon(entry, files)])
			.filter(([, icon]) => icon),
	);
}

export { resolveEntryIcons, resolveServiceInitial };
