// Golden receipts compare regular delivery files and replace the saved manifest atomically.
import { createHash } from "node:crypto";
import {
	lstatSync,
	mkdtempSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, posix, sep } from "node:path";

const SHA256_DIGEST = /^[a-f\d]{64}$/;
export const GOLDEN_RECEIPT_FILES = Object.freeze({
	lstatSync,
	mkdtempSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
});

export const resolvePathOrder = (left, right) => {
	if (left < right) {
		return -1;
	}
	if (left > right) {
		return 1;
	}
	return 0;
};
const buildMemberKey = ({ distribution, path }) => `${distribution}/${path}`;

const checkFile = (path, { root, distribution, files }) => {
	const absolute = join(root, path);
	const fileStatus = files.lstatSync(absolute);

	if (fileStatus.isSymbolicLink())
		throw new Error(`${path}: symbolic link in build output`);
	if (fileStatus.isDirectory()) {
		return files.readdirSync(absolute).flatMap((name) =>
			checkFile(path ? `${path}/${name}` : name, {
				root,
				distribution,
				files,
			}),
		);
	}
	if (!fileStatus.isFile()) throw new Error(`${path}: expected a regular file`);

	return [
		{
			distribution,
			path,
			type: "file",
			sha256: createHash("sha256")
				.update(files.readFileSync(absolute))
				.digest("hex"),
		},
	];
};

export const readBuiltFiles = (
	root,
	saving,
	{ roots, files = GOLDEN_RECEIPT_FILES },
) => {
	const physicalRoot = files.realpathSync(root);

	return Object.entries(roots)
		.flatMap(([distribution, folder]) => {
			const path = join(physicalRoot, folder);

			if (!(files.lstatSync(path, { throwIfNoEntry: false }) || saving))
				return [];

			const physical = files.realpathSync(path);

			if (!physical.startsWith(physicalRoot + sep) || path !== physical) {
				throw new Error(
					`${folder}: symbolic link or path outside the build root`,
				);
			}
			if (!files.lstatSync(path).isDirectory())
				throw new Error(`${folder}: expected a distribution directory`);

			const members = checkFile("", { root: physical, distribution, files });

			if (saving && !members.length)
				throw new Error(`${folder}: empty distribution`);

			return members;
		})
		.sort((left, right) =>
			resolvePathOrder(buildMemberKey(left), buildMemberKey(right)),
		);
};

export const checkGoldenManifest = (
	golden,
	distributionRoots,
	complete = true,
) => {
	const { revision, files } = golden;

	if (
		typeof revision !== "string" ||
		!revision ||
		!Array.isArray(files) ||
		(complete && !files.length)
	) {
		throw new Error("invalid build golden: expected a revision and files");
	}

	let previous = "";
	const coveredMembers = new Set();

	for (const { distribution, path, type, sha256 } of files) {
		if (
			!Object.hasOwn(distributionRoots, distribution) ||
			typeof path !== "string" ||
			!path ||
			path !== posix.normalize(path) ||
			path.endsWith("/") ||
			path.includes("\\") ||
			posix.isAbsolute(path) ||
			path === "." ||
			path === ".." ||
			path.startsWith("../") ||
			buildMemberKey({ distribution, path }) <= previous ||
			type !== "file" ||
			!SHA256_DIGEST.test(sha256)
		) {
			throw new Error(`invalid build golden entry: ${path}`);
		}
		coveredMembers.add(distribution);
		previous = buildMemberKey({ distribution, path });
	}
	if (complete && coveredMembers.size !== Object.keys(distributionRoots).length)
		throw new Error("invalid build golden: missing distribution files");
};

export const saveGolden = (
	root,
	revision,
	{ settings, builtRoot = root, files = GOLDEN_RECEIPT_FILES },
) => {
	const golden = {
		revision,
		files: readBuiltFiles(builtRoot, true, {
			roots: settings.distributionRoots,
			files,
		}),
	};

	checkGoldenManifest(golden, settings.distributionRoots);

	const output = join(root, settings.goldenPath);

	files.mkdirSync(dirname(output), { recursive: true });

	const scratch = files.mkdtempSync(
		join(dirname(output), settings.saveScratchPrefix),
	);

	try {
		const next = join(scratch, settings.inventoryFile);
		files.writeFileSync(next, `${JSON.stringify(golden, null, 2)}\n`);
		files.renameSync(next, output);
	} finally {
		files.rmSync(scratch, { recursive: true });
	}

	return golden;
};

export const checkGolden = (
	root,
	golden,
	{
		settings,
		roots = settings.distributionRoots,
		files = GOLDEN_RECEIPT_FILES,
	},
) => {
	checkGoldenManifest(golden, settings.distributionRoots);

	return checkFiles(
		golden.files,
		readBuiltFiles(root, false, { roots, files }),
	);
};

export const checkFiles = (heldFiles, builtMembers) => {
	const heldFileDigests = new Map(
		heldFiles.map((file) => [buildMemberKey(file), file.sha256]),
	);
	const builtFileDigests = new Map(
		builtMembers.map((file) => [buildMemberKey(file), file.sha256]),
	);

	return [...new Set([...heldFileDigests.keys(), ...builtFileDigests.keys()])]
		.sort(resolvePathOrder)
		.flatMap((path) => {
			if (!heldFileDigests.has(path)) return [{ path, change: "added" }];
			if (!builtFileDigests.has(path)) return [{ path, change: "removed" }];
			if (builtFileDigests.get(path) !== heldFileDigests.get(path))
				return [{ path, change: "changed" }];

			return [];
		});
};
