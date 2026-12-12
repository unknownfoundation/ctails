// Inspect what the loader registers, including Balloon's gzip JSON. Search metadata and transport paths
// have no text destination. Unknown string fields are inspected, so a new label or fragment cannot slip by.
import { gunzipSync } from "node:zlib";
import { readPart } from "../../build/parts.mjs";
import { forestAnswerIds } from "../texts/parts.mjs";
import { scanMarkup } from "./scan.mjs";
import { forestField, forestMarkup, forestSource } from "./forest.mjs";

const SEARCH_METADATA =
	/^areas\[\d+\]\.(?:id|headingId|name\.ref|cards\[\d+\]\.(?:status|names|definition))$|^uncovered\[\d+\]\.name$/;
const QUIZ_METADATA =
	/^id$|^questions\[\d+\]\.(?:area|group|kind|field)$|^services\[[^\]]+\]\.(?:field|reportField|icon|iconSrc|href)$|^areaName\.field$|^groups\.[^.]+\.(?:area|field)$/;

export function scanPart({ name, text, file, site, context = {}, ...options }) {
	const part = readPart({ name, text });
	if (part.problem) throw new Error(file + ": " + part.problem);
	if (site === "cloudforest" && name === "answer-index") {
		const ids = forestAnswerIds(part.content);
		const pages = context.forest?.pages;
		const findings =
			pages && (ids.length !== pages.size || ids.some((id) => !pages.has(id)))
				? [file + ": answer IDs differ from the Forest deck"]
				: [];
		return { findings, texts: 0, answerIds: ids.length };
	}
	let content = part.content;
	if (typeof content === "string" && content.startsWith("H4sI"))
		content = JSON.parse(gunzipSync(Buffer.from(content, "base64")));
	const quiz = site === "cloudballoon" && Array.isArray(content?.questions);
	const search = site === "cloudsoup" && name === "search-index";
	const forest = site === "cloudforest";
	const findings = [];
	let texts = 0;
	let checkpointFields = 0;
	function visit(value, path, source) {
		if (typeof value === "string") {
			if (
				(search && SEARCH_METADATA.test(path)) ||
				(quiz && QUIZ_METADATA.test(path))
			)
				return;
			const field = forest && forestField(name, path);
			if (field === "metadata") return;
			if (field === "checkpoint") {
				checkpointFields++;
				return;
			}
			if (field === "data") {
				texts++;
				if (value !== source)
					findings.push(
						`${file}#${path}:1: text ${JSON.stringify(value)} differs from the Forest source`,
					);
				return;
			}
			if (typeof source === "string" && source === value) {
				texts++;
				return;
			}
			const html = forest ? forestMarkup(name, path, value) : value;
			const result = scanMarkup({
				...options,
				html,
				site,
				context,
				file: file + "#" + path,
			});
			texts += result.texts;
			findings.push(...result.findings);
			return;
		}
		if (value === null || typeof value !== "object") return;
		for (const [key, child] of Object.entries(value)) {
			const next =
				Array.isArray(value) || (quiz && path === "services")
					? path + "[" + key + "]"
					: [path, key].filter(Boolean).join(".");
			let expected = source?.[key];
			if (forest)
				expected = forestSource(name, path, key, child, context) ?? expected;
			if (quiz && path === "questions") {
				const record = child.field && context.resolve?.(child.field);
				expected =
					record?.found && record.value?.id === child.id
						? record.value
						: undefined;
			}
			if (
				quiz &&
				/^services\[[^\]]+\]$/.test(path) &&
				(key === "name" || key === "reportName")
			) {
				const ref = key === "name" ? value.field : value.reportField;
				if (ref) expected = context.resolve(ref).value;
			}
			if (
				quiz &&
				key === "name" &&
				(path === "areaName" || /^groups\.[^.]+$/.test(path))
			) {
				expected = context.resolve?.(value.field)?.value;
			}
			if (
				search &&
				/^areas\[\d+\]\.name$/.test(path) &&
				key === "text" &&
				value.ref
			)
				expected = context.resolve(value.ref).value;
			visit(child, next, expected);
		}
	}
	visit(content, "", undefined);
	return { findings, texts, checkpointFields };
}
