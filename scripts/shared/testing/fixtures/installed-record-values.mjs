import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT } from "../../../../src/shared/build/source-files.mjs";
import { requireServiceIconAsset } from "../../../../src/shared/build/service-icon.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
	readProductRecordValue,
	resolveProductRecordPath,
} from "../../../../src/shared/build/source-record.mjs";
import { collectSingleCheck } from "./check-selection-values.mjs";
import { runProductRecords } from "../../../check/product-records/product-records.mjs";
import { buildRecordSourceValues } from "./record-source-values.mjs";

const PRODUCTS = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];

const FIXTURE_ROOT = "/record-case";

const TEXT = /\.(?:json|mjs|css)$/;

const CLEAN_RECORDS_COUNT =
	/product-records: 77 record files read, 32 schemas read, .*\b0 findings/;

const CLEAN_AGGREGATE = /all: 1 checks run, 0 failed$/;

const FAILING_AGGREGATE = /all: 1 checks run, 1 failed$/;

const installedFolders = [
	...PRODUCTS.flatMap((product) => [
		`data/${product}`,
		`src/${product}/config`,
	]),
	"src/cloudforest/locales",
	"src/shared/assets",
];

let installed;

const readInstalledRecords = () => {
	if (installed) return installed;
	const included = installedFolders
		.filter((folder) => existsSync(join(ROOT, folder)))
		.flatMap((folder) =>
			readdirSync(join(ROOT, folder), { recursive: true, withFileTypes: true })
				.filter((entry) => entry.isFile())
				.map((entry) => relative(ROOT, join(entry.parentPath, entry.name))),
		);
	for (const product of PRODUCTS) {
		const folder = `src/${product}/`;
		const file = `${folder}page-registry.mjs`;
		const registry = readSourceRecord(readFileSync(join(ROOT, file), "utf8"));
		included.push(file);
		if (registry.parameterRegistry)
			included.push(folder + registry.parameterRegistry);
		for (const name of registry.areaRegistries ?? [])
			included.push(folder + name);
	}
	installed = Object.fromEntries(
		included.map((file) => [
			file,
			TEXT.test(file) ? readFileSync(join(ROOT, file), "utf8") : "",
		]),
	);
	return installed;
};

const summarize = (report) => {
	const { code, lines } = collectSingleCheck("product-records", report);
	return { status: code, stdout: `${lines.join("\n")}\n`, stderr: "" };
};

export const buildInstalledRecordValues = () => {
	const files = { ...readInstalledRecords() };
	const pathInTrial = (path) => {
		const name = relative(FIXTURE_ROOT, path);
		const [folder, product, ...parts] = name.split("/");
		if (folder !== "data" || !name.endsWith(".json")) return name;
		const file = parts.join("/");
		const exists = (candidate) => Object.hasOwn(files, candidate);
		if (!file.startsWith("schemas/"))
			return resolveProductRecordPath(product, file, { exists });
		const schema = file.slice("schemas/".length, -".schema.json".length);
		let stem = schema;
		if (product === "cloudballoon" && schema === "cards")
			stem = "cards/services";
		else if (product === "cloudsoup" && schema === "uncovered")
			stem = "search/uncovered";
		else if (product === "cloudsunset" && schema === "site")
			stem = "about/site";
		return resolveProductRecordPath(product, `${stem}.json`, {
			exists,
			schemaName: schema,
		});
	};
	const readBytes = (path) => {
		const value = files[pathInTrial(path)];
		if (value === undefined)
			throw Error(`missing prepared record input: ${path}`);
		return value;
	};
	const writeBytes = (path, value) => {
		files[pathInTrial(path)] = value;
	};
	const removeFile = (path) => {
		delete files[pathInTrial(path)];
	};
	const listFiles = (path) => {
		const prefix = `${pathInTrial(path)}/`;
		return Object.keys(files)
			.filter((file) => file.startsWith(prefix))
			.map((file) => file.slice(prefix.length));
	};
	const move = (from, to) => {
		const fromPath = pathInTrial(from);
		const toPath = pathInTrial(to);
		for (const file of Object.keys(files)) {
			if (file === fromPath || file.startsWith(`${fromPath}/`)) {
				files[toPath + file.slice(fromPath.length)] = files[file];
				delete files[file];
			}
		}
	};
	const check = (product) => {
		const { context, sources } = buildRecordSourceValues(files, product);
		const report = runProductRecords(context, {
			sources,
			readIconAsset: (_root, entry, folder) => {
				if (!sources.exists(join(folder, entry.file)))
					throw Error(`${entry.id}: missing service icon ${entry.file}`);
				return requireServiceIconAsset(ROOT, entry, folder);
			},
		});
		return summarize(report);
	};
	const checkWithValue = (file, { edit, verify, product }) => {
		const path = join(FIXTURE_ROOT, file);
		const original = readBytes(path);
		try {
			writeBytes(path, edit(original));
			verify(check(product));
		} finally {
			writeBytes(path, original);
		}
	};
	const checkWithEditedBytes = (file, edit, verify) =>
		checkWithValue(file, { edit, verify });
	const checkWithRecord = (file, { edit, verify, product }) =>
		checkWithValue(file, {
			product,
			verify,
			edit: (original) => {
				const sourceFile = pathInTrial(join(FIXTURE_ROOT, file));
				const value = readProductRecordValue(original, sourceFile);
				edit(value);
				if (!sourceFile.endsWith(".mjs")) return JSON.stringify(value);
				return renderSourceRecord(
					sourceFile.includes("/locales/") ? { entries: value } : value,
				);
			},
		});
	const checkWithEditedRecord = (file, edit, verify) =>
		checkWithRecord(file, { edit, verify });
	const checkWithoutFile = (file) => {
		const path = join(FIXTURE_ROOT, file);
		const original = readBytes(path);
		try {
			removeFile(path);
			const result = check();
			assert.equal(result.status, 1, result.stdout + result.stderr);
			return result;
		} finally {
			writeBytes(path, original);
		}
	};
	const checkRecordPlant = (file, edit, { diagnostic, findingFile = file }) => {
		const [, product] = findingFile.split("/");
		const sourceFile = pathInTrial(join(FIXTURE_ROOT, findingFile));
		checkWithRecord(file, {
			product,
			edit,
			verify: (result) => {
				assert.equal(result.status, 1, result.stdout + result.stderr);
				const lines = result.stdout
					.split("\n")
					.filter((line) => line.startsWith(`product-records: ${sourceFile}:`));
				for (const pattern of [diagnostic].flat())
					assert.ok(
						lines.some((line) => pattern.test(line)),
						`missing ${pattern}\n${result.stdout}`,
					);
				assert.match(result.stdout.trimEnd(), FAILING_AGGREGATE);
			},
		});
	};
	return {
		root: FIXTURE_ROOT,
		readBytes,
		writeBytes,
		removeFile,
		listFiles,
		move,
		check,
		checkWithEditedBytes,
		checkWithEditedRecord,
		checkWithoutFile,
		checkRecordPlant,
	};
};

export const expectRecordsPass = (result) => {
	assert.equal(result.status, 0, result.stdout + result.stderr);
	assert.match(result.stdout, CLEAN_RECORDS_COUNT);
	assert.match(result.stdout.trimEnd(), CLEAN_AGGREGATE);
};
