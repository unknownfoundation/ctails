// Motion reads the computed tokens.
import { MILLISECONDS_PER_SECOND } from "../../shared/consts/time.mjs";
import { root, pageDocument } from "../board-page.mjs";

const REM = "rem";
const MS = "ms";
export function readToken(name) {
	return getComputedStyle(root).getPropertyValue(name).trim();
}
export function readPixels(name) {
	const v = readToken(name);
	return v.slice(-REM.length) === REM
		? parseFloat(v) * parseFloat(getComputedStyle(root).fontSize)
		: parseFloat(v);
}
// a token written as a sum (calc(…)) is resolved by the browser on a probe element, as a duration
export function readMilliseconds(name) {
	let v = readToken(name);
	if (/^calc/.test(v)) {
		const p = pageDocument.createElement("i");
		p.style.transitionDuration = v;
		pageDocument.body.appendChild(p);
		v = getComputedStyle(p).transitionDuration;
		p.remove();
	}
	return v.slice(-MS.length) === MS
		? parseFloat(v)
		: parseFloat(v) * MILLISECONDS_PER_SECOND;
}
