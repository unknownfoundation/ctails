// Source reports use the same authored file boundary as the checks.
import { join } from "node:path";
import { CHECK_CONTEXT } from "../config/check-context.mjs";
import { buildCheckContext } from "./build-check-context.mjs";
import { calculateTextOrder } from "./calculate-text-order.mjs";

const TEXT_SOURCE = /\.(?:m?js|css|html|svg|json)$/;
const ROLE_FOLDER = /\/(engine|views|managers|adapters|build)\//;
const ROLE_FILE = /-(view|manager|adapter)\.mjs$/;

export const readSourceRole = (path) => {
	const folder = ROLE_FOLDER.exec(path)?.[1];
	if (folder) return folder;
	const single = ROLE_FILE.exec(path)?.[1];
	return single ? single + "s" : "module";
};

export const readSourceInventory = (args, readContext = buildCheckContext) => {
	const context = readContext(args, CHECK_CONTEXT);
	const { root, listCheckFiles, readFileText, resolveRelativePath } = context;
	const files = listCheckFiles(join(root, context.sourceFolder)).map(
		(file) => ({
			path: resolveRelativePath(file),
			source: TEXT_SOURCE.test(file) ? readFileText(file) : undefined,
		}),
	);

	return {
		context,
		files: files.sort((left, right) =>
			calculateTextOrder(left.path, right.path),
		),
	};
};
