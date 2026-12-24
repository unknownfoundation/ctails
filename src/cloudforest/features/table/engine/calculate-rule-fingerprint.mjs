// Identify the rules under which a saved table was dealt.

import { FNV_OFFSET, FNV_PRIME } from "../consts/fnv-hash.mjs";

const HEXADECIMAL = 16;

const FINGERPRINT_WIDTH = 8;

export const calculateRuleFingerprint = (rules) => {
	let hash = FNV_OFFSET;
	const source = JSON.stringify(rules);
	for (let index = 0; index < source.length; index++)
		hash = Math.imul(hash ^ source.charCodeAt(index), FNV_PRIME);
	return (hash >>> 0).toString(HEXADECIMAL).padStart(FINGERPRINT_WIDTH, "0");
};
