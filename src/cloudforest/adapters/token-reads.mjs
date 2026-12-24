// Motion reads the computed tokens.
import {
	parseCssTokenPixels,
	parseCssDurationMilliseconds,
} from "../../shared/adapters/style-tokens.mjs";
import { pageDocument, root } from "./board-page.mjs";

const calcPrefixPattern = /^calc/;

export const readToken = (name) => {
	return getComputedStyle(root).getPropertyValue(name).trim();
};

export const readPixels = (name) => {
	return parseCssTokenPixels(readToken(name), getComputedStyle(root).fontSize);
};

// a token written as a sum (calc(…)) is resolved by the browser on a probe element, as a duration
export const readMilliseconds = (name) => {
	let value = readToken(name);
	if (calcPrefixPattern.test(value)) {
		const probe = pageDocument.createElement("i");
		probe.style.transitionDuration = value;
		pageDocument.body.appendChild(probe);
		value = getComputedStyle(probe).transitionDuration;
		probe.remove();
	}
	return parseCssDurationMilliseconds(value);
};
