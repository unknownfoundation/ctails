// Publish Latin font faces together so the stylesheet always has its local sources.
import "../../shared/node/require-node-version.mjs";
import {
	cpSync,
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { STATUS_CODES } from "node:http";
import { basename, dirname, join, posix } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { FONT_FETCH } from "./settings.mjs";

const LATIN_MARKER = "/* latin */";
const FACE_RULE = /^\s*(@font-face\s*\{[^{}]*\})/;
const FACE_URL = /url\((https:\/\/[^)]+\.woff2)\)/;
const FACE_STYLE = /font-style:\s*([\p{L}\p{N}_]+)/u;
const SOURCE_LINE = /src:[^\n]*\n/;

const loadFontBytes = async (address, { browser, timeout }, request) => {
	const response = await request(address, {
		headers: { "User-Agent": browser },
		signal: AbortSignal.timeout(timeout),
	});

	if (!response.ok) {
		const reason = response.statusText || STATUS_CODES[response.status];

		throw new Error(`HTTP Error ${response.status}: ${reason}`);
	}

	return Buffer.from(await response.arrayBuffer());
};

const readLatinFace = (section, { folder, number, metrics }) => {
	const label = `${folder}: Latin face ${number}`;
	const block = FACE_RULE.exec(section)?.[1];

	if (!block) throw new Error(`${label}: expected a complete font-face rule`);

	const address = FACE_URL.exec(block)?.[1];
	const style = FACE_STYLE.exec(block)?.[1];

	if (!(address && style))
		throw new Error(`${label}: expected a WOFF2 URL and font style`);

	const name = posix.join(folder, `${folder}-${style}-${number}.woff2`);
	const stylesheet = block.replaceAll(address, name);

	return {
		address,
		name,
		label,
		stylesheet: metrics
			? stylesheet.replace(SOURCE_LINE, (line) => line + metrics)
			: stylesheet,
	};
};

const loadLatinSections = async (query, folder, { settings, request }) => {
	try {
		const bytes = await loadFontBytes(
			`${settings.service}?family=${query}&display=swap`,
			settings,
			request,
		);
		const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

		return decoder.decode(bytes).split(LATIN_MARKER).slice(1);
	} catch (error) {
		throw new Error(`${folder}: stylesheet: ${error.message}`, {
			cause: error,
		});
	}
};

const loadFontSet = async (settings, request) => {
	const faces = [];
	const fonts = new Map();

	for (const [folder, query] of Object.entries(settings.families)) {
		const sections = await loadLatinSections(query, folder, {
			settings,
			request,
		});

		if (!sections.length)
			throw new Error(`${folder}: no Latin face in the stylesheet`);

		const metrics = settings.faceMetrics[folder];
		for (const [index, section] of sections.entries()) {
			const { address, name, label, stylesheet } = readLatinFace(section, {
				folder,
				number: index + 1,
				metrics,
			});
			try {
				fonts.set(name, await loadFontBytes(address, settings, request));
			} catch (error) {
				throw new Error(`${label}: ${error.message}`, { cause: error });
			}
			faces.push(stylesheet);
		}
	}

	return { faces, fonts };
};

const isSymbolicPath = (path) => {
	return lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink() === true;
};

const writeStagedFaces = (
	staged,
	{ faces, fonts },
	{ stylesheet, provenance, writeFile },
) => {
	for (const [name, content] of fonts) {
		const path = join(staged, name);
		const family = dirname(path);

		if (isSymbolicPath(family) || isSymbolicPath(path))
			throw new Error(`${name}: staged font path is a symbolic link`);
		mkdirSync(family, { recursive: true });
		writeFile(path, content);
		if (!readFileSync(path).equals(content))
			throw new Error(`${name}: staged font differs from the fetched file`);
	}

	const sheet = join(staged, stylesheet);

	if (isSymbolicPath(sheet))
		throw new Error(`${stylesheet}: staged stylesheet path is a symbolic link`);
	writeFile(sheet, `${provenance}\n${faces.join("\n")}\n`, "utf8");
};

export const writeFontSet = (
	target,
	fontSet,
	{ writeFile = writeFileSync, moveFile = renameSync, ...settings },
) => {
	const parent = dirname(target);

	mkdirSync(parent, { recursive: true });

	const destination = existsSync(target)
		? realpathSync(target)
		: join(realpathSync(parent), basename(target));
	const work = mkdtempSync(join(dirname(destination), settings.stagingPrefix));
	const staged = join(work, settings.nextFolder);
	const previous = join(work, settings.previousFolder);

	try {
		if (existsSync(destination))
			cpSync(destination, staged, {
				recursive: true,
				verbatimSymlinks: true,
				preserveTimestamps: true,
			});
		else mkdirSync(staged);
		writeStagedFaces(staged, fontSet, { ...settings, writeFile });

		if (existsSync(destination)) moveFile(destination, previous);
		try {
			moveFile(staged, destination);
		} catch (error) {
			if (existsSync(previous)) moveFile(previous, destination);
			throw error;
		}
		if (existsSync(previous)) rmSync(previous, { recursive: true });
	} finally {
		// If restoration fails, the previous complete set is the recovery copy.
		if (!existsSync(previous)) rmSync(work, { recursive: true });
	}
};

export const runFontPublication = async (
	root,
	settings,
	{ request = fetch, publish = writeFontSet } = {},
) => {
	try {
		const fontSet = await loadFontSet(settings, request);
		publish(join(root, settings.destination), fontSet, settings);
		return {
			code: 0,
			line: `${Object.keys(settings.families).length} families, ${fontSet.fonts.size} files, ${settings.stylesheet} written with ${fontSet.faces.length} faces`,
		};
	} catch (error) {
		return { code: 1, line: error.message };
	}
};

if (import.meta.main) {
	const { code, line } = await runFontPublication(ROOT, FONT_FETCH);
	(code === 0 ? writeOutputLine : writeProblemLine)(line);
	process.exitCode = code;
}
