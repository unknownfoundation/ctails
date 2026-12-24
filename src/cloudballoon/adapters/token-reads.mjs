// Read computed timing values in the unit used by browser scheduling.
import { parseCssDurationMilliseconds } from "../../shared/adapters/style-tokens.mjs";

let css;

export const readDurationMilliseconds = (name) =>
	parseCssDurationMilliseconds(css.getPropertyValue(name).trim());

export const bindTokenReads = () => {
	css = getComputedStyle(document.documentElement);
};
