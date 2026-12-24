// A lone entry starts in the first track. Tables span the section, and nested entries stay in their parent's track.

import { TRACK_TABLE, TRACK_NESTED } from "../consts/comparison.mjs";

export const resolveSectionColumns = (kind, count) => {
	return kind === TRACK_TABLE || kind === TRACK_NESTED || count < 2 ? 1 : 2;
};
