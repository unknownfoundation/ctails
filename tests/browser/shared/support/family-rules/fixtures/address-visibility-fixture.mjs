// Boxes, controls and judging helpers that the address visibility tests share.
import assert from "node:assert/strict";

export const WIDTH = 360;

export const HEIGHT = 740;

export const PRODUCT_URL = "file:///build/cloudsoup/";

export const viewport = { width: WIDTH, height: HEIGHT, scrollWidth: WIDTH };

export const box = ({ left, top, right, bottom }) => ({
	left,
	top,
	right,
	bottom,
});

export const controlBox = { left: 10, top: 10, right: 110, bottom: 50 };

export const center = { x: 60, y: 30, hit: "#answer", reaches: true };

export const corner = { x: 11, y: 11, hit: "#answer", reaches: true };

export const words = "An answer with all its words";

export const fieldKey = "page_address";

export const list = "#answers";

export const buildJudge =
	(findVisibilityFindings) =>
	(
		observations,
		{ fieldNames = new Set([fieldKey]), listValues = new Map() } = {},
	) => {
		return findVisibilityFindings(
			{
				viewport,
				elements: [],
				presses: [],
				focus: [],
				windows: [],
				textClips: [],
				lists: [],
				rows: [],
				...observations,
			},
			{ productUrl: PRODUCT_URL, fieldNames, listValues },
		);
	};

export const buildFindingsExpectation =
	(judge) => (observations, expected, options) => {
		assert.deepEqual(
			judge(observations, options).map(({ rule, selector }) => [
				rule,
				selector,
			]),
			expected,
		);
	};
