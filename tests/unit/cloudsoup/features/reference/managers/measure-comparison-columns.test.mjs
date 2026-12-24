import assert from "node:assert/strict";
import { it } from "node:test";
import { measureComparisonColumn } from "../../../../../../src/cloudsoup/features/reference/managers/measure-comparison-columns.mjs";

const heading = { max: 30, min: 16, padding: 9 };

const cell = { padding: 11 };

const number = { max: 51, min: 20, padding: 5 };

const marker = {};

const geometry = (content) => {
	const probes = [];
	return {
		probes,
		layout: {
			buildTextProbe(element) {
				let width = element.max;
				const probe = {
					readWidth: () => width,
					minimize: () => {
						width = element.min;
					},
					paintWidth: (pixels) => {
						width = pixels;
					},
					readLineHeight: () => 17,
					readHeight: () =>
						width >= (element.twoLines ?? element.max) ? 34 : 51,
					remove: () => probes.splice(probes.indexOf(probe), 1),
				};
				probes.push(probe);
				return probe;
			},
			readPadding: (element) => element.padding ?? 0,
			readCell: () => content,
			readMarkerWidth: () => 15,
		},
	};
};

it("adds heading padding to both bounds and releases its measurement probe", () => {
	const { layout, probes } = geometry(null);
	assert.deepEqual(measureComparisonColumn(layout, heading, []), {
		minimum: 25,
		preferred: 39,
	});
	assert.deepEqual(probes, []);
});

it("keeps a number on one line and includes its marker and padding", () => {
	const { layout, probes } = geometry({
		text: number,
		isNumber: true,
		flag: marker,
	});
	assert.deepEqual(measureComparisonColumn(layout, heading, [cell]), {
		minimum: 82,
		preferred: 82,
	});
	assert.deepEqual(probes, []);
});

it("finds the narrowest width that fits a wrapped name on two lines without adding a marker", () => {
	const { layout } = geometry({ text: { max: 60, min: 20, twoLines: 30 } });
	assert.deepEqual(measureComparisonColumn(layout, { max: 1, min: 1 }, [{}]), {
		minimum: 20,
		preferred: 30,
	});
});

it("includes the qualifier's minimum width without widening its preferred lines", () => {
	const { layout } = geometry({
		text: { max: 15, min: 10, twoLines: 12 },
		condition: { max: 60, min: 25, twoLines: 40 },
	});
	assert.deepEqual(measureComparisonColumn(layout, { max: 1, min: 1 }, [{}]), {
		minimum: 25,
		preferred: 25,
	});
});
