// Reuse a checked part across setup requests, not an unchecked response.
import { readGzipJson } from "./core.mjs";
import { checkQuizArea } from "./question-parts.mjs";
let loader;
const decodedAreas = new Map();
export async function readArea(id, retry) {
  if (decodedAreas.has(id)) return decodedAreas.get(id);
  const result = await (retry ? loader.retry(id) : loader.load(id));
  if (result.state !== 'ready') throw new Error(result.reason);
  const part = await readGzipJson(result.content);
  checkQuizArea(part,id);
  decodedAreas.set(id, part);
  return part;
}

export function initializeQuestionPartLoader() {
  loader = window.CTales.parts.start({ base: 'parts/' });
}
