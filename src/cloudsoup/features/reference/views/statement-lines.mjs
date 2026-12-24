// Statements and named parts share the same claim, reason and target markup.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

const renderLegacyId = (item) =>
	item.legacyId ? ` id="${formatHtmlText(item.legacyId)}"` : "";

export const buildStatementLineView = ({
	renderField,
	renderReason,
	renderLabelledWord,
}) => {
	const renderStatementLabel = (value) =>
		value.word
			? renderLabelledWord(value.word, { attrs: ' class="label"' })
			: renderField(value, { attrs: ' class="label"' });

	const renderTargetLink = (target, { address, isLocal }) => {
		const name = renderField(target.name);
		return isLocal
			? ` ${name}`
			: ` <a class="to" href="${formatHtmlText(address)}">${name}</a>`;
	};

	const renderStatementLine = (
		lineRecord,
		{ className, tag, labels, targetAddress },
	) => {
		const labelMarkup = labels
			.map((label) => `${renderStatementLabel(label)} `)
			.join("");
		const situation = lineRecord.situation
			? `${renderField(lineRecord.situation, { attrs: ' class="situation"' })} `
			: "";
		const reason = lineRecord.reason
			? ` ${renderReason(lineRecord.reason)}`
			: "";
		let target = "";
		if (lineRecord.target) {
			target = targetAddress
				? renderTargetLink(lineRecord.target, targetAddress)
				: ` ${renderField(lineRecord.target.name)}`;
		}
		return `<${tag} class="statement-line${className ? ` ${className}` : ""}" data-level="${lineRecord.level}"><p class="ours">${labelMarkup}${situation}${renderField(lineRecord.claim, { attrs: ' class="claim"' })}${reason}${target}</p></${tag}>`;
	};

	return { renderStatementLine, renderTargetLink, renderLegacyId };
};
