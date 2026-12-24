import { drawing } from "../../../src/cloudsoup/build/content/drawings.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import { renderField } from "../../../src/cloudsoup/build/templates/render-field.mjs";
import {
	renderCheckedDate,
	renderConditionField,
	renderFieldDay,
	renderReason,
} from "../../../src/cloudsoup/build/templates/field-markup.mjs";
import {
	formatWordList,
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "../../../src/cloudsoup/build/content/locales.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
} from "../../../src/cloudsoup/build/paths.mjs";
import {
	buildSourceList,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../../../src/cloudsoup/build/content/sources.mjs";
import { buildServiceSigns } from "../../../src/cloudsoup/build/templates/service-icon.mjs";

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
	buildSourceList,
	renderSourceNamedByField,
	renderSunsetSource,
	resolveAreaCycle: () => 1,
	groupCycleById: new Map([["storage", 1]]),
};
export const signs = buildServiceSigns({
	drawing,
	buildRelativeAddress,
	buildAwsIconPath,
	renderLabelledWord,
});
