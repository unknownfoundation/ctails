import { buildStatementTargetAddress } from "./engine/build-reference-preparation.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	resolvePartLineClass,
	selectLineLabels,
} from "./engine/statement-labels.mjs";
import { buildStatementLineView } from "./views/statement-lines.mjs";

export const buildStatementLines = (inputs) => {
	const view = buildStatementLineView(inputs);
	const renderLabelText = (value) =>
		value.word ? inputs.renderWord(value.word) : formatHtmlText(value.text);

	const renderTargetLink = (target, pagePath) =>
		view.renderTargetLink(
			target,
			buildStatementTargetAddress(target, pagePath, inputs),
		);

	const renderStatementLine = (
		lineRecord,
		{
			at: pagePath,
			className = "",
			sectionName = null,
			tag = "div",
			hasTargetLinks = true,
		},
	) => {
		return view.renderStatementLine(lineRecord, {
			className,
			tag,
			labels: selectLineLabels(lineRecord, sectionName, renderLabelText),
			targetAddress:
				hasTargetLinks && lineRecord.target
					? buildStatementTargetAddress(lineRecord.target, pagePath, inputs)
					: null,
		});
	};

	const renderPartLines = (lines, { at: pagePath, hasTargetLinks = true }) => {
		return lines
			.map((record) =>
				renderStatementLine(record, {
					at: pagePath,
					className: resolvePartLineClass(record),
					hasTargetLinks,
				}),
			)
			.join("");
	};
	return {
		renderLegacyId: view.renderLegacyId,
		renderStatementLine,
		renderPartLines,
		renderTargetLink,
	};
};
