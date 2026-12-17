// Missing icon assets fail the build so every entry draws the artwork its record names.
import { buildSourceFileReader } from "../../shared/build/source-files.mjs";
import { basename, join } from "node:path";
import { SERVICE_ICON_FILE } from "../../shared/build/service-icon.mjs";
import { ENTRY_ICON_FILES } from "./page-settings.mjs";
import { CROSS_PRODUCT_SOURCE_FOLDER } from "./paths.mjs";
import { writeBuildProblem } from "../../shared/build/problems.mjs";
import { ICON_PACKAGE } from "../consts/register-vocabulary.mjs";

const PACKAGE_FOLDER = join(
	CROSS_PRODUCT_SOURCE_FOLDER,
	"assets",
	"icons",
	"aws",
);
const FILE_ENDING = ".svg";
// "Amazon" and "AWS" are not a name's first letter, as in Cloud Soup
const NAME_LEAD = /^(?:Amazon|AWS)\s+/;
const LETTER = /[A-Za-z0-9]/;
function resolveServiceInitial(name) {
	const m = LETTER.exec(name.replace(NAME_LEAD, ""));
	return m ? m[0].toUpperCase() : "";
}

function listSharedIconFiles() {
	return new Set(
		buildSourceFileReader()
			.list(join(CROSS_PRODUCT_SOURCE_FOLDER, "assets", "icons"))
			.filter((file) => file.endsWith(FILE_ENDING))
			.map((file) => basename(file)),
	);
}

function resolveEntryIcon(item, files) {
	const { icon } = item;
	if (icon === null) return null;
	const file =
		icon.kind === ICON_PACKAGE
			? icon.file
			: (ENTRY_ICON_FILES[icon.value] ?? icon.value);
	if (SERVICE_ICON_FILE.test(file)) {
		if (!buildSourceFileReader().exists(join(PACKAGE_FOLDER, file)))
			writeBuildProblem(
				`AWS icon package: ${item.id} takes ${file}, which the family’s AWS icons lack`,
			);
		return "aws/" + file;
	}
	if (!files.has(file))
		writeBuildProblem(`${item.id}: missing shared icon ${file}`);
	return file;
}

// A row without artwork uses a letter tile.
function resolveEntryIcons(items) {
	const files = listSharedIconFiles();
	return new Map(
		items
			.map((entry) => [entry.id, resolveEntryIcon(entry, files)])
			.filter(([, icon]) => icon),
	);
}

export { resolveEntryIcons, resolveServiceInitial };
