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

export const REPORT_FOLDERS = Object.freeze({
	checks: "reports/checks",
	tests: "reports/tests",
	acceptance: "reports/acceptance",
	addresses: "reports/addresses",
	frames: "reports/frames",
	changes: "reports/changes",
	smoke: "reports/smoke",
});

function canonicalPath(path) {
	if (lstatSync(path, { throwIfNoEntry: false })) return realpathSync(path);
	return join(canonicalPath(dirname(path)), basename(path));
}

function contains(folder, path) {
	const member = relative(folder, path);
	return (
		member !== ".." && !member.startsWith(".." + sep) && !isAbsolute(member)
	);
}

export function resolveReportPath(path, { site, kind }) {
	const folder = REPORT_FOLDERS[kind];
	const requested = resolve(path);
	const realFolder = join(realpathSync(site), folder);
	const inKind =
		contains(join(site, folder), requested) || contains(realFolder, requested);
	const target = inKind ? canonicalPath(requested) : null;
	if (!target || !contains(realFolder, target))
		throw new Error("output must be in " + folder);
	return target;
}

export function writeReport(path, data, { site, kind }) {
	const target = resolveReportPath(path, { site, kind });
	const folder = resolveReportPath(dirname(target), { site, kind });
	mkdirSync(folder, { recursive: true });
	// A finished report replaces its directory entry, so a hard link cannot redirect the write.
	const temporary = join(folder, randomUUID());
	try {
		writeFileSync(temporary, data, { flag: "wx" });
		renameSync(temporary, target);
	} finally {
		rmSync(temporary, { force: true });
	}
}

export function makeReportRun(site, kind, { label, startedAt, pid }) {
	const reports = resolveReportPath(join(site, REPORT_FOLDERS[kind]), {
		site,
		kind,
	});
	mkdirSync(reports, { recursive: true });
	const timestamp = startedAt.toISOString().replaceAll(":", "-");
	const stem = `${timestamp}-${label}-${pid}`;
	for (let sequence = 1; ; sequence++) {
		const folder = join(reports, sequence === 1 ? stem : `${stem}-${sequence}`);
		try {
			mkdirSync(folder, { mode: 0o700 });
			return folder;
		} catch (error) {
			if (error.code !== "EEXIST") throw error;
		}
	}
}
