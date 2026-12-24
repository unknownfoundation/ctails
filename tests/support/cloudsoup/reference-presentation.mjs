import { drawing } from "../../../src/cloudsoup/pages/drawings.mjs";
import {
	buildDomId,
	renderCheckedDate,
	renderConditionField,
	renderField,
	renderFieldDay,
	renderReason,
} from "../../../src/cloudsoup/pages/field-markup.mjs";
import {
	formatWordList,
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "../../../src/cloudsoup/pages/locales.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
} from "../../../src/cloudsoup/pages/paths.mjs";
import {
	prepareSourceList,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../../../src/cloudsoup/pages/sources.mjs";
import { createServiceSigns } from "../../../src/cloudsoup/shared/service-icon.mjs";

const words = { readRawWord, renderLabelledWord, renderWord };
const addresses = {
	buildDomId,
	buildAreaPagePath,
	buildCardPagePath,
	buildRelativeAddress,
};
export const markupInputs = {
	...words,
	...addresses,
	drawing,
	renderCheckedDate,
	renderConditionField,
	renderField,
	renderFieldDay,
	renderReason,
	formatWordList,
	prepareSourceList,
	renderSourceNamedByField,
	renderSunsetSource,
	resolveAreaCycle: () => 1,
	groupCycleById: new Map([["storage", 1]]),
};
export const signs = createServiceSigns({
	drawing,
	buildRelativeAddress,
	buildAwsIconPath,
	renderLabelledWord,
});
