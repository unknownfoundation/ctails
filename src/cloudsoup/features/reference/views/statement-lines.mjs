// Statements and named parts share the same claim, reason and target markup.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	resolvePartLineClass,
	selectLineLabels,
} from "../engine/statement-labels.mjs";

export function buildStatementLines({
	renderField,
	renderReason,
	buildDomId,
	renderLabelledWord,
	renderWord,
	buildRelativeAddress,
	buildCardPagePath,
}) {
	const readLabelText = (value) =>
		value.word ? renderWord(value.word) : formatHtmlText(value.text);
	const renderStatementLabel = (value) =>
		value.word
			? renderLabelledWord(value.word, { attrs: ' class="label"' })
			: renderField(value, { attrs: ' class="label"' });

	function buildTargetAddress(target, pagePath) {
		if (target.service === undefined) return `#${buildDomId(target.part)}`;
		return buildRelativeAddress(
			pagePath,
			buildCardPagePath(target.area, target.service),
			target.part ?? null,
		);
	}

	function renderTargetLink(target, pagePath) {
		const address = buildTargetAddress(target, pagePath);
		const name = renderField(target.name);
		return address.startsWith("#")
			? ` ${name}`
			: ` <a class="to" href="${formatHtmlText(address)}">${name}</a>`;
	}

	function renderStatementLine(
		lineRecord,
		{
			at: pagePath,
			className = "",
			sectionName = null,
			tag = "div",
			id = "",
			neighbour = "",
			hasTargetLinks = true,
		},
	) {
		const labelMarkup = selectLineLabels(lineRecord, sectionName, readLabelText)
			.map((label) => `${renderStatementLabel(label)} `)
			.join("");
		const situation = lineRecord.situation
			? `${renderField(lineRecord.situation, { attrs: ' class="situation"' })} `
			: "";
		const reason = lineRecord.reason
			? ` ${renderReason(lineRecord.reason)}`
			: "";
		let target = "";
		if (!neighbour && lineRecord.target) {
			target = hasTargetLinks
				? renderTargetLink(lineRecord.target, pagePath)
				: ` ${renderField(lineRecord.target.name)}`;
		}
		return `<${tag} class="statement-line${className ? ` ${className}` : ""}"${id ? ` id="${id}"` : ""} data-level="${lineRecord.level}">${neighbour}<p class="ours">${labelMarkup}${situation}${renderField(lineRecord.claim, { attrs: ' class="claim"' })}${reason}${target}</p></${tag}>`;
	}

	const renderLegacyId = (item) =>
		item.legacyId ? ` id="${formatHtmlText(item.legacyId)}"` : "";

	function renderPartLines(lines, { at: pagePath, hasTargetLinks = true }) {
		return lines
			.map((record) => {
				const className = resolvePartLineClass(record);
				return renderStatementLine(record, {
					at: pagePath,
					className,
					hasTargetLinks,
				});
			})
			.join("");
	}

	return {
		renderLegacyId,
		renderStatementLine,
		renderPartLines,
		renderTargetLink,
	};
}
