// Infer the shape of the supplied records so their common schema can validate every item.
// Usage: <content file.json>
import "../../shared/node/require-node-version.mjs";
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { COMMAND_PATHS } from "../wordmarks/settings.mjs";
import {
	mkdtempSync,
	readFileSync,
	renameSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import {
	isAuthoredSource,
	buildSourceFileReader,
} from "../../../src/shared/build/source-files.mjs";
import { readValueKind } from "../../../src/shared/build/read-value-kind.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const SCHEMA = "https://json-schema.org/draft/2020-12/schema";
const INPUT_EXTENSION = /\.json$/;

const buildInferredSchema = (values) => {
	const types = [...new Set(values.map(readValueKind))];

	if (types.includes("integer") && types.includes("number"))
		types.splice(types.indexOf("integer"), 1);

	const out = {
		type: types.length === 1 ? types[0] : types.sort(calculateTextOrder),
	};
	const objects = values.filter((value) => readValueKind(value) === "object");

	if (objects.length) {
		const keys = [...new Set(objects.flatMap(Object.keys))];
		const requiredKeys = [];
		out.properties = Object.fromEntries(
			keys.map((key) => {
				const samples = objects
					.filter((object) => Object.hasOwn(object, key))
					.map((object) => object[key]);

				if (samples.length === objects.length) requiredKeys.push(key);

				return [key, buildInferredSchema(samples)];
			}),
		);
		if (requiredKeys.length) out.required = requiredKeys;
		out.additionalProperties = false;
	}

	const arrays = values.filter((value) => readValueKind(value) === "array");
	const items = arrays.flat();

	if (arrays.length && items.length) out.items = buildInferredSchema(items);

	return out;
};

const readSchemaInput = (file, out) => {
	const sources = buildSourceFileReader(ROOT);
	const authored = isAuthoredSource(
		relative(ROOT, resolve(file)),
		REPOSITORY_LAYOUT.authoredRoots,
	);
	const source = authored ? sources.resolvePhysicalFile(resolve(file)) : file;
	const output = authored ? sources.resolvePhysicalFile(resolve(out)) : out;
	const input = statSync(source);
	const destination = statSync(output, { throwIfNoEntry: false });
	return {
		output,
		input,
		destination,
		readContents: () =>
			authored
				? sources.readFile(resolve(file), "utf8")
				: readFileSync(file, "utf8"),
	};
};

const publishSchema = (output, contents) => {
	const scratch = mkdtempSync(
		join(dirname(output), COMMAND_PATHS.schemaPrefix),
	);
	try {
		// Publish by renaming so a destination link can never redirect the write into another file.
		const staged = join(scratch, basename(output));
		writeFileSync(staged, contents);
		renameSync(staged, output);
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
};

export const runSchemaCommand = (
	args,
	{ readInput = readSchemaInput, publish = publishSchema } = {},
) => {
	const [file] = args;
	if (args.length !== 1 || !file.endsWith(".json"))
		return {
			code: 2,
			line: "usage: node scripts/build/schema/schema.mjs <content file.json>",
		};
	const out = file.replace(INPUT_EXTENSION, SHARED_PATHS.schemaSuffix);
	try {
		const { output, input, destination, readContents } = readInput(file, out);
		if (destination?.dev === input.dev && destination.ino === input.ino)
			throw new Error(`${out}: schema destination aliases the input`);
		const schema = {
			$schema: SCHEMA,
			$comment: `Written by scripts/build/schema/schema.mjs from ${basename(file)}; not edited by hand.`,
			...buildInferredSchema([JSON.parse(readContents())]),
		};
		publish(output, `${JSON.stringify(schema, null, 2)}\n`);
		return { code: 0, line: `schema: ${basename(out)} written` };
	} catch (error) {
		return { code: 1, line: `schema: ${error.message}` };
	}
};

if (import.meta.main) {
	const { code, line } = runSchemaCommand(process.argv.slice(2));
	(code === 0 ? writeOutputLine : writeProblemLine)(line);
	process.exitCode = code;
}
