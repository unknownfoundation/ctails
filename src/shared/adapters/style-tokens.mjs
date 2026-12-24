import { MILLISECONDS_PER_SECOND } from "../consts/time.mjs";

export const parseCssDurationMilliseconds = (value) =>
	value.endsWith("ms")
		? parseFloat(value)
		: parseFloat(value) * MILLISECONDS_PER_SECOND;

export const parseCssTokenPixels = (value, rootFontSize) =>
	value.endsWith("rem")
		? parseFloat(value) * parseFloat(rootFontSize)
		: parseFloat(value);
