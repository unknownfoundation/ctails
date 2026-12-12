// Writes a site's parts of the data and their list into its dist/, and holds the budget: a part is a script file that
// registers its content under a name (window.CTales.parts.register('<name>', <content>), read by shared/
// features/loader.js); the list gives each part's name, file, bytes and checksum (the SHA-256 of the JSON of its
// content, as the loader computes it), as parts.json and as parts.js, which declares it to a page opened from a file.
// Each part uses the default byte budget. A site's first-load budget covers the page and the files it loads,
// excluding fonts. A site names its parts in the `parts` of its
// src/<site>/build.json, { "out": "<folder in dist>", "files": [{ "name": "<kebab-case>", "source": "<file from the
// repository's root>" }] }; scripts/build/dist.mjs calls this only for a site that does. Nothing runs when loaded.
import { openSourceFiles } from "../repository/source-files.mjs";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const LIST_JSON = "parts.json";
const LIST_SCRIPT = "parts.js";
const PART_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const READ_LIMIT_MS = 1000;

const checksumOf = (content) =>
	createHash("sha256").update(JSON.stringify(content), "utf8").digest("hex");

// What a part's script registers: the script runs where only window.CTales.parts.register exists. A problem names the
// part and what is wrong; the content comes back only for a script that registers its own name once.
export function readPart({ name, text }) {
	const registered = [];
	const sandbox = {
		window: {
			CTales: {
				parts: {
					register: (registeredName, content) =>
						registered.push({ registeredName, content }),
				},
			},
		},
	};
	try {
		vm.runInNewContext(text, sandbox, { timeout: READ_LIMIT_MS });
	} catch (err) {
		return { problem: `part ${name}: its script throws: ${err.message}` };
	}
	if (registered.length === 0)
		return { problem: `part ${name}: its script registers nothing` };
	if (registered.length > 1)
		return {
			problem: `part ${name}: its script registers ${registered.length} contents, not one`,
		};
	const [{ registeredName, content }] = registered;
	if (registeredName !== name)
		return {
			problem: `part ${name}: its script registers the name ${registeredName}`,
		};
	const json = JSON.stringify(content);
	if (json === undefined)
		return { problem: `part ${name}: its content has no JSON form` };
	// the content comes back as an object of this realm: the script's own belongs to the sandbox it ran in
	return { content: JSON.parse(json) };
}

export function resolveParts(root, _site, parts) {
	if (!parts?.areaRecords) return parts;
	const { file, list, populated, omit, prefix = "" } = parts.areaRecords;
	const path = file;
	const records = JSON.parse(openSourceFiles(root).read(path, "utf8"));
	const rows = list ? records[list] : records;
	if (!Array.isArray(rows))
		throw new Error(path + ": expected a list of areas");
	const areas = rows.filter(
		(row) => row.id !== omit && (!populated || row[populated].length),
	);
	const files = areas.map(({ id }) => {
		const name = prefix + id;
		return { name, source: join("dist", parts.out, name + ".js") };
	});
	return { ...parts, files: [...(parts.files ?? []), ...files] };
}

function checkConfig(parts) {
	if (!parts || typeof parts !== "object" || Array.isArray(parts))
		return ["parts: build.json gives no object"];
	const problems = [];
	const { out, files } = parts;
	if (
		typeof out !== "string" ||
		!out ||
		out.startsWith("/") ||
		out.endsWith("/") ||
		out.split("/").includes("..")
	)
		problems.push(
			'parts: "out" is a folder of dist/, with no leading or trailing "/" and no ".."',
		);
	if (!Array.isArray(files) || !files.length)
		problems.push('parts: "files" is a list of at least one part');
	return problems;
}

// The list of the parts a build.json names, and the text of each: `read` gives a source file's text, or null where the
// file is missing. Every fault is a problem; the list is in the order of the names.
export function listParts({ parts, read, budgets = readWeightBudgets() }) {
	const problems = checkConfig(parts);
	if (problems.length) return { list: [], texts: new Map(), problems };
	const list = [];
	const texts = new Map();
	const names = new Set();
	const sources = new Set();
	for (const entry of parts.files) {
		const { name, source } = entry || {};
		if (typeof name !== "string" || !PART_NAME.test(name)) {
			problems.push(
				`parts: the name ${JSON.stringify(name)} is not kebab-case`,
			);
			continue;
		}
		if (typeof source !== "string" || !source) {
			problems.push(`part ${name}: it has no source`);
			continue;
		}
		if (names.has(name)) {
			problems.push(`part ${name}: listed twice`);
			continue;
		}
		if (sources.has(source)) {
			problems.push(
				`part ${name}: the file ${source} is listed under another name`,
			);
			continue;
		}
		names.add(name);
		sources.add(source);
		const text = read(source);
		if (text === null) {
			problems.push(`part ${name}: no file ${source}`);
			continue;
		}
		const bytes = Buffer.byteLength(text, "utf8");
		problems.push(...weighPart(`part ${name}`, bytes, budgets));
		const { content, problem } = readPart({ name, text });
		if (problem) {
			problems.push(problem);
			continue;
		}
		list.push({
			name,
			file: `${name}.js`,
			bytes,
			checksum: checksumOf(content),
		});
		texts.set(name, text);
	}
	list.sort((a, b) => (a.name < b.name ? -1 : 1));
	return { list, texts, problems };
}

export function readWeightBudgets(
	root = fileURLToPath(new URL("../../", import.meta.url)),
) {
	const file = join(root, "scripts/check/weight/budgets.json");
	const { default: bytes, sites } = JSON.parse(readFileSync(file, "utf8"));
	if (
		!Number.isSafeInteger(bytes) ||
		bytes <= 0 ||
		!sites ||
		typeof sites !== "object" ||
		Array.isArray(sites)
	) {
		throw new Error(
			"weight/budgets.json needs a positive default byte limit and a sites object",
		);
	}
	for (const [site, row] of Object.entries(sites)) {
		if (
			!Number.isSafeInteger(row?.bytes) ||
			row.bytes <= 0 ||
			typeof row.reason !== "string" ||
			!row.reason.trim()
		) {
			throw new Error(
				`weight/budgets.json: ${site} needs a positive byte limit and a reason`,
			);
		}
	}
	return { default: bytes, sites };
}

export function weighPart(label, bytes, budgets) {
	return bytes > budgets.default
		? [`${label}: ${bytes} bytes, over the budget of ${budgets.default} a part`]
		: [];
}

// pages: [{ page, bytes }], each page's measured first-load bytes without fonts
export function weighFirstLoads(pages, site, budgets = readWeightBudgets()) {
	const row = Object.hasOwn(budgets.sites, site) ? budgets.sites[site] : null;
	const limit = row?.bytes ?? budgets.default;
	const problems = [];
	for (const { page, bytes } of pages) {
		if (bytes > limit)
			problems.push(
				`${page}: its first load is ${bytes} bytes without the fonts, over the budget of ${limit}${row ? " (" + row.reason + ")" : ""}`,
			);
	}
	return problems;
}

export const renderListScript = (list) =>
	`window.CTales.parts.declare(${JSON.stringify(list)});\n`;

// Writes the parts and their list under dist/<out>/ when nothing is wrong; answers the list, the files it wrote (paths
// in dist/) and the problems, and writes nothing where there is one.
export function writeParts({
	root,
	dist,
	parts,
	pages,
	site = basename(dirname(dist)),
}) {
	const read = (source) => {
		const sources = openSourceFiles(root);
		return sources.exists(source) ? sources.read(source, "utf8") : null;
	};
	const budgets = readWeightBudgets(root);
	const { list, texts, problems } = listParts({ parts, read, budgets });
	problems.push(...weighFirstLoads(pages, site, budgets));
	if (problems.length) return { list, files: [], problems };
	mkdirSync(join(dist, parts.out), { recursive: true });
	const written = [...list.map(({ file }) => file), LIST_JSON, LIST_SCRIPT];
	for (const item of list)
		writeFileSync(join(dist, parts.out, item.file), texts.get(item.name));
	writeFileSync(
		join(dist, parts.out, LIST_JSON),
		`${JSON.stringify({ parts: list }, null, 2)}\n`,
	);
	writeFileSync(join(dist, parts.out, LIST_SCRIPT), renderListScript(list));
	return {
		list,
		files: written.map((file) => `${parts.out}/${file}`),
		problems,
	};
}
