import os from "node:os";
import { MENTIONS } from "./settings.mjs";

/** @param {string} path */
const startsWithMachinePath = (path) =>
	MENTIONS.machinePaths.some((pattern) => pattern.exec(path)?.index === 0);

// Match the spelling present on disk. A value assembled at run time has no path to read here.
/** @param {string} text */
export const hasMachinePath = (text) => {
	const localText = text.replace(MENTIONS.pathLookalikes, " ");
	for (const [, path] of localText.matchAll(MENTIONS.fileUrl)) {
		// A file URL can put a slash before a drive letter or home marker.
		if (
			startsWithMachinePath(path) ||
			(path.startsWith("/") && startsWithMachinePath(path.slice(1)))
		)
			return true;
	}
	const paths = localText.replace(MENTIONS.fileUrl, " ");
	return MENTIONS.machinePaths.some((pattern) => pattern.test(paths));
};

export const buildMachineNameChecks = () => {
	const names = [
		[os.userInfo().username, "a machine user name"],
		[os.hostname(), "a machine host name"],
	];
	const checks = [];
	for (const [name, reason] of names) {
		if (
			name.length < MENTIONS.minimumMachineNameLength ||
			MENTIONS.commonMachineNames.has(name.toLowerCase())
		)
			continue;
		const word = String.raw`[\p{L}\p{N}_]`;
		const pattern = new RegExp(
			`(?<!${word})${RegExp.escape(name)}(?!${word})`,
			"iu",
		);
		checks.push({ pattern, reason });
	}
	return checks;
};
