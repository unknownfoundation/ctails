import { dirname, join, relative, sep } from "node:path";
import { runDistributionBuild } from "../../../../../build/distribution/distribution.mjs";
import { resolveDistSource } from "../../../../../build/distribution/find-distribution-source.mjs";
import { DELIVERY } from "../../../../../build/site/settings.mjs";
import { FAMILY_ASSET_PATHS } from "../../../../../shared/config/asset-paths.mjs";
import { PART_DELIVERY } from "../../../../../shared/config/part-delivery.mjs";
import { writeParts } from "../../../../../shared/delivery/write-parts.mjs";
import { findScriptAddress } from "../../../../../shared/delivery/script-addresses.mjs";
import { calculateTextOrder } from "../../../../../shared/repository/calculate-text-order.mjs";

const root = "/distribution-values";

const product = "demo";

const shared = "shared";

const registry = Object.fromEntries([
	["FAMILY_FOLDER", "src/shared"],
	["SOURCE_FOLDER", "src"],
	["SITES", { demo: {}, other: {} }],
]);

const fsError = (code, path) => new Error(`${code}: ${path}`);

export const distributionValues = (
	entries,
	{
		settings = {},
		siblings = {},
		made = {},
		buildParts,
		folders = [],
		budgets = { default: 512000, sites: {} },
		availableProducts = Object.keys(registry.SITES),
	} = {},
) => {
	const members = new Map(
		Object.entries({
			LICENSE: "Code copyright and licence",
			"LICENSE-CONTENT": "Text copyright and licence",
			...entries,
		}).map(([path, text]) => [join(root, path), Buffer.from(text)]),
	);
	const directories = new Set();
	const createDirectories = (path) => {
		for (
			let current = path;
			current.startsWith(root);
			current = dirname(current)
		)
			directories.add(current);
	};
	for (const file of members.keys()) createDirectories(dirname(file));
	for (const folder of folders) createDirectories(join(root, folder));
	const copied = [];
	const problems = [];
	const listPaths = () => [...members.keys(), ...directories];
	const isDirectory = (path) =>
		directories.has(path) ||
		listPaths().some((entry) => entry.startsWith(path + sep));
	const exists = (path) => members.has(path) || isDirectory(path);
	const readFile = (path, encoding) => {
		const bytes = members.get(path);
		if (!bytes) throw fsError(isDirectory(path) ? "EISDIR" : "ENOENT", path);
		return encoding ? bytes.toString(encoding) : bytes;
	};
	const writeFile = (path, bytes) => {
		if (isDirectory(path)) throw fsError("EISDIR", path);
		members.set(path, Buffer.from(bytes));
	};
	const files = {
		readFileSync: readFile,
		writeFileSync: writeFile,
		mkdirSync: createDirectories,
		readdirSync: (path) => {
			if (!isDirectory(path)) throw fsError("ENOENT", path);
			const children = listPaths()
				.filter((entry) => entry.startsWith(path + sep))
				.map((entry) => relative(path, entry).split(sep)[0]);
			return [...new Set(children)].sort(calculateTextOrder);
		},
		statSync: (path, { throwIfNoEntry = true } = {}) => {
			if (!exists(path)) {
				if (throwIfNoEntry) throw fsError("ENOENT", path);
				return;
			}
			return {
				isFile: () => members.has(path),
				isDirectory: () => isDirectory(path),
				size: members.get(path)?.length,
			};
		},
		copyFileSync: (from, to) => {
			writeFile(to, readFile(from));
			copied.push([relative(root, from), relative(root, to)]);
		},
		existsSync: exists,
		unlinkSync: (path) => members.delete(path),
		rmdirSync: (path) => directories.delete(path),
	};
	const source = resolveDistSource(root, product, {
		assets: FAMILY_ASSET_PATHS,
		delivery: DELIVERY,
		familyOutput: shared,
		availableProducts,
		registry,
	});
	const publishParts = (parts, pages) =>
		writeParts(
			{
				root,
				budgets,
				delivery: PART_DELIVERY,
				dist: join(root, DELIVERY.folder),
				parts,
				pages,
				site: product,
			},
			{
				readSources: () => ({
					exists: (path) => members.has(join(root, path)) || members.has(path),
					read: (path) =>
						readFile(members.has(path) ? path : join(root, path), "utf8"),
				}),
				findDeliveredScript: (path) =>
					findScriptAddress(path, (folder) =>
						isDirectory(folder) ? files.readdirSync(folder) : [],
					),
				createFolder: createDirectories,
				writeFile,
			},
		);

	const run = (site = product) => {
		problems.length = 0;
		return runDistributionBuild(
			{
				root,
				product: site,
				settings: site === product ? settings : siblings[site],
				availableProducts,
				source,
				sources: {
					exists: (path) => members.has(path),
					locate: (path) => path,
					read: readFile,
				},
				made,
				readBuild: (sibling) => siblings[sibling],
				buildParts: buildParts ?? publishParts,
			},
			{ files, writeProblem: (line) => problems.push(line) },
		);
	};
	return {
		run,
		problems,
		copied,
		source,
		root,
		exists: (path) => exists(join(root, path)),
		read: (path) => readFile(join(root, path), "utf8"),
		write: (path, text) => writeFile(join(root, path), text),
		remove: (path) => members.delete(join(root, path)),
		published: () =>
			Object.fromEntries(
				[...members]
					.filter(([file]) => file.startsWith(join(root, "dist") + sep))
					.map(([file, bytes]) => [
						relative(join(root, "dist"), file),
						bytes.toString(),
					]),
			),
	};
};
