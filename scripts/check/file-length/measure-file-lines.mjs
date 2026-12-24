// Binary assets have no source lines; a final line break terminates the last line.
import { isUtf8 } from "node:buffer";

const LINE_BREAK = /\r\n|\n|\r/g;

const FINAL_LINE_BREAK = /[\r\n]$/;

export const measureFileLines = (bytes) => {
	if (bytes.includes(0) || !isUtf8(bytes)) return null;
	if (!bytes.length) return 0;

	const text = bytes.toString("utf8");
	const breaks = [...text.matchAll(LINE_BREAK)].length;

	return breaks + Number(!FINAL_LINE_BREAK.test(text));
};
