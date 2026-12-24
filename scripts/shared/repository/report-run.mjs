// UTC timestamps sort by start time and an exclusive mkdir keeps simultaneous runs apart.
import { randomUUID } from "node:crypto";
import {
	lstatSync,
	mkdirSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import {
	basename,
	dirname,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
} from "node:path";

const PRIVATE_FOLDER_MODE = 0o700;

const hasPhysicalEntry = (path) =>
	Boolean(lstatSync(path, { throwIfNoEntry: false }));

const resolveCanonicalPath = (path, readers) => {
	if (readers.hasEntry(path)) return readers.realPath(path);

	return join(resolveCanonicalPath(dirname(path), readers), basename(path));
};

const isPathInsideFolder = (folder, path) => {
	const member = relative(folder, path);

	return (
		member !== ".." && !member.startsWith(".." + sep) && !isAbsolute(member)
	);
};

export const resolveReportPath = (
	path,
	{ site, folder, hasEntry = hasPhysicalEntry, realPath = realpathSync },
) => {
	const requested = resolve(path);
	const realFolder = join(realPath(site), folder);
	const inKind =
		isPathInsideFolder(join(site, folder), requested) ||
		isPathInsideFolder(realFolder, requested);
	const target = inKind
		? resolveCanonicalPath(requested, { hasEntry, realPath })
		: null;

	if (!(target && isPathInsideFolder(realFolder, target)))
		throw new Error("output must be in " + folder);

	return target;
};

export const writeReport = (path, data, { site, folder }) => {
	const target = resolveReportPath(path, { site, folder });
	const directory = resolveReportPath(dirname(target), { site, folder });

	mkdirSync(directory, { recursive: true });

	// Replace the report’s directory entry so a hard link cannot redirect the write.
	const temporary = join(directory, randomUUID());

	try {
		writeFileSync(temporary, data, { flag: "wx" });
		renameSync(temporary, target);
	} finally {
		rmSync(temporary, { force: true });
	}
};

export const buildReportRun = (
	site,
	folder,
	{
		label,
		startedAt,
		pid,
		readPath = resolveReportPath,
		createFolder = mkdirSync,
	},
) => {
	const reports = readPath(join(site, folder), {
		site,
		folder,
	});

	createFolder(reports, { recursive: true });

	const timestamp = startedAt.toISOString().replaceAll(":", "-");
	const stem = `${timestamp}-${label}-${pid}`;

	for (let sequence = 1; ; sequence++) {
		const candidateFolder = join(
			reports,
			sequence === 1 ? stem : `${stem}-${sequence}`,
		);
		try {
			createFolder(candidateFolder, { mode: PRIVATE_FOLDER_MODE });

			return candidateFolder;
		} catch (error) {
			if (error.code !== "EEXIST") throw error;
		}
	}
};
