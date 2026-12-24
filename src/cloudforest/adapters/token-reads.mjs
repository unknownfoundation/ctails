// Motion reads the computed tokens.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
import { root, pageDocument } from "../board-page.mjs";

const calcPrefixPattern = /^calc/;

const REM = "rem";
const MS = "ms";
export function readToken(name) {
	return getComputedStyle(root).getPropertyValue(name).trim();
}
export function readPixels(name) {
	const value = readToken(name);
	return value.slice(-REM.length) === REM
		? parseFloat(value) * parseFloat(getComputedStyle(root).fontSize)
		: parseFloat(value);
}
// a token written as a sum (calc(…)) is resolved by the browser on a probe element, as a duration
export function readMilliseconds(name) {
	let value = readToken(name);
	if (calcPrefixPattern.test(value)) {
		const probe = pageDocument.createElement("i");
		probe.style.transitionDuration = value;
		pageDocument.body.appendChild(probe);
		value = getComputedStyle(probe).transitionDuration;
		probe.remove();
	}
	return value.slice(-MS.length) === MS
		? parseFloat(value)
		: parseFloat(value) * MILLISECONDS_PER_SECOND;
}
