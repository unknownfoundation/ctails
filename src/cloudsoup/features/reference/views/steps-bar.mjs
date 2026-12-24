import { BAR_ID } from "../../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";

// Follow the direction with the destination's area or group when it changes.
const renderStepLabel = ({
	contextName,
	word,
	markup: { renderField, renderLabelledWord },
}) => {
	if (!contextName) return renderLabelledWord(word);
	return renderLabelledWord("steps.context", {
		fill: { step: renderLabelledWord(word), place: renderField(contextName) },
		sources: { step: { label: word }, place: { field: contextName.ref } },
	});
};

// Previous and Next follow the card order; the first card has no Previous and the last no Next.
export const renderCardNavigationBar = (steps, presentation) => {
	const { renderField, renderWord, renderDrawing } = presentation;
	const renderStepLink = (step, { id, word, before = "", after = "" }) =>
		step
			? `<a class="action-button quiet-button step" id="${id}" href="${formatHtmlText(step.href)}"><span><span class="step-label">${before}${renderStepLabel({ contextName: step.contextName, word, markup: presentation })}${after}</span> <span class="step-name">${renderField(step.shortName)}</span></span></a>`
			: "";
	return `<nav class="soup-bar" id="${BAR_ID}" aria-label="${renderWord("steps.navigation")}" hidden>
${renderStepLink(steps.previous, { id: "prev", word: "steps.previous", before: renderDrawing("arrow-previous") })}
${renderStepLink(steps.next, { id: "next", word: "steps.next", after: renderDrawing("arrow-next") })}
</nav>`;
};
