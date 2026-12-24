// Reuse a checked part across setup requests, not an unchecked response.
import { PART_STATE } from "../../../../shared/consts/part-state.mjs";
import { FAMILY_GLOBAL_NAME } from "../../../../shared/consts/family-global.mjs";
import { readGzipJson } from "./gzip-json.mjs";

let loader;

const decodedAreas = new Map();

export const readArea = async (id, retry) => {
	if (decodedAreas.has(id)) return decodedAreas.get(id);
	const result = await (retry ? loader.retry(id) : loader.load(id));
	if (result.state !== PART_STATE.ready) throw new Error(result.reason);
	const part = await readGzipJson(result.content);
	decodedAreas.set(id, part);
	return part;
};

export const bindQuestionPartLoader = () => {
	loader = window[FAMILY_GLOBAL_NAME].parts.start({
		index: document.documentElement.dataset.partList || undefined,
	});
};
