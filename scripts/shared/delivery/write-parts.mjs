// The loader and build share exact part identities and byte limits so the page can trust content loaded on demand.
import { FAMILY_GLOBAL_NAME } from "../../../src/shared/consts/family-global.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import vm from "node:vm";
import { buildScriptAddress, findScriptAddress } from "./script-addresses.mjs";

const calculatePartChecksum = (content) =>
	createHash("sha256").update(JSON.stringify(content), "utf8").digest("hex");

const checkConfig = (parts) => {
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
	if (!(Array.isArray(files) && files.length))
		problems.push('parts: "files" is a list of at least one part');

	return problems;
};

const readPartDeclaration = (entry, names, { sources, namePattern }) => {
	const { name, source } = entry || {};

	if (typeof name !== "string" || !namePattern.test(name))
		return {
			problem: `parts: the name ${JSON.stringify(name)} is not kebab-case`,
		};
	if (typeof source !== "string" || !source)
		return { problem: `part ${name}: it has no source` };
	if (names.has(name)) return { problem: `part ${name}: listed twice` };
	if (sources.has(source))
		return {
			problem: `part ${name}: the file ${source} is listed under another name`,
		};
	names.add(name);
	sources.add(source);

	return { name, source };
};

// Evaluate the part with only its registration entry available.
export const readPart = ({ name, text }, { evaluateTimeout }) => {
	const registeredParts = [];
	const writePart = (registeredPart, partContent) =>
		registeredParts.push({
			registeredName: registeredPart,
			content: partContent,
		});
	const sandbox = {
		window: {
			[FAMILY_GLOBAL_NAME]: {
				parts: {
					register: writePart,
				},
			},
		},
	};

	try {
		vm.runInNewContext(text, sandbox, { timeout: evaluateTimeout });
	} catch (err) {
		return { problem: `part ${name}: its script throws: ${err.message}` };
	}
	if (registeredParts.length === 0)
		return { problem: `part ${name}: its script registers nothing` };
	if (registeredParts.length > 1)
		return {
			problem: `part ${name}: its script registers ${registeredParts.length} contents, not one`,
		};

	const [{ registeredName, content }] = registeredParts;

	if (registeredName !== name)
		return {
			problem: `part ${name}: its script registers the name ${registeredName}`,
		};

	const json = JSON.stringify(content);

	// biome-ignore lint/suspicious/noUnnecessaryConditions: A registered function or undefined value has no JSON form.
	if (json === undefined)
		return { problem: `part ${name}: its content has no JSON form` };

	// Copy the registered value into this realm to keep its prototypes local.
	return { content: JSON.parse(json) };
};

export const requireWeightBudgets = (policy, label) => {
	const { default: bytes, sites: budgetsByProduct } = policy;

	if (
		!Number.isSafeInteger(bytes) ||
		bytes <= 0 ||
		!budgetsByProduct ||
		typeof budgetsByProduct !== "object" ||
		Array.isArray(budgetsByProduct)
	) {
		throw new Error(
			`${label} needs a positive default byte limit and a sites object`,
		);
	}
	for (const [product, row] of Object.entries(budgetsByProduct)) {
		if (
			!Number.isSafeInteger(row?.bytes) ||
			row.bytes <= 0 ||
			typeof row.reason !== "string" ||
			!row.reason.trim()
		) {
			throw new Error(
				`${label}: ${product} needs a positive byte limit and a reason`,
			);
		}
	}

	return { default: bytes, sites: budgetsByProduct };
};

export const checkPartWeight = (label, bytes, budgets) => {
	return bytes > budgets.default
		? [`${label}: ${bytes} bytes, over the budget of ${budgets.default} a part`]
		: [];
};

export const listParts = ({ parts, read, budgets, delivery }) => {
	const problems = checkConfig(parts);

	if (problems.length) return { list: [], texts: new Map(), problems };

	const list = [];
	const texts = new Map();
	const names = new Set();
	const sources = new Set();

	for (const entry of parts.files) {
		const {
			name,
			source,
			problem: declarationProblem,
		} = readPartDeclaration(entry, names, {
			sources,
			namePattern: delivery.namePattern,
		});
		if (declarationProblem) {
			problems.push(declarationProblem);
			continue;
		}
		const text = read(source);
		if (text === null) {
			problems.push(`part ${name}: no file ${source}`);
			continue;
		}
		const bytes = Buffer.byteLength(text, "utf8");
		problems.push(...checkPartWeight(`part ${name}`, bytes, budgets));
		const { content, problem } = readPart({ name, text }, delivery);
		if (problem) {
			problems.push(problem);
			continue;
		}
		list.push({
			name,
			file: buildScriptAddress(`${name}.js`, text),
			bytes,
			checksum: calculatePartChecksum(content),
		});
		texts.set(name, text);
	}
	list.sort((left, right) => (left.name < right.name ? -1 : 1));

	return { list, texts, problems };
};

export const checkFirstLoadWeights = (pages, product, budgets) => {
	const row = Object.hasOwn(budgets.sites, product)
		? budgets.sites[product]
		: null;
	const limit = row?.bytes ?? budgets.default;
	const problems = [];

	for (const { page, bytes } of pages) {
		if (bytes > limit)
			problems.push(
				`${page}: its first load is ${bytes} bytes without the fonts, over the budget of ${limit}${row ? ` (${row.reason})` : ""}`,
			);
	}

	return problems;
};

export const renderListScript = (list) =>
	`window.${FAMILY_GLOBAL_NAME}.parts.declare(${JSON.stringify(list)});\n`;

// Write output only from a fully valid part set.
export const writeParts = (
	{
		root,
		budgets,
		delivery,
		dist,
		parts,
		pages,
		site: product = basename(dirname(dist)),
	},
	{
		readSources = buildSourceFileReader,
		findDeliveredScript = findScriptAddress,
		createFolder = mkdirSync,
		writeFile = writeFileSync,
	} = {},
) => {
	const read = (source) => {
		const sources = readSources(root);

		if (sources.exists(source)) return sources.read(source, "utf8");

		const staged = resolve(root, source);

		if (dirname(staged) !== join(dist, parts.out)) return null;

		const delivered = findDeliveredScript(staged);

		return sources.exists(delivered) ? sources.read(delivered, "utf8") : null;
	};
	const { list, texts, problems } = listParts({
		parts,
		read,
		budgets,
		delivery,
	});

	const index = renderListScript(list);
	const scriptIndex = buildScriptAddress(delivery.scriptIndex, index);
	const indexAddress = `${parts.out}/${scriptIndex}`;
	const weighedPages =
		typeof pages === "function" ? pages(indexAddress) : pages;

	problems.push(...checkFirstLoadWeights(weighedPages, product, budgets));
	if (problems.length) return { list, files: [], problems };
	createFolder(join(dist, parts.out), { recursive: true });

	const writtenFiles = [
		...list.map(({ file }) => file),
		delivery.jsonIndex,
		scriptIndex,
	];

	for (const item of list)
		writeFile(join(dist, parts.out, item.file), texts.get(item.name));
	writeFile(
		join(dist, parts.out, delivery.jsonIndex),
		`${JSON.stringify({ parts: list }, null, delivery.jsonIndent)}\n`,
	);
	writeFile(join(dist, parts.out, scriptIndex), index);

	return {
		list,
		files: writtenFiles.map((file) => `${parts.out}/${file}`),
		scriptIndex: indexAddress,
		problems,
	};
};
