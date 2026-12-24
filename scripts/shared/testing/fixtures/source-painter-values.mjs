import bar from "../../../../src/shared/locales/bar.mjs";
import common from "../../../../src/shared/locales/control.mjs";
import masthead from "../../../../src/shared/locales/masthead.mjs";
import question from "../../../../src/shared/locales/question.mjs";
import search from "../../../../src/shared/locales/search.mjs";
import source from "../../../../src/shared/locales/source.mjs";
import { buildSourceModuleReader } from "./source-module-values.mjs";

const family = { bar, common, masthead, question, search, source };
export const readSourcePainterWord = (key) =>
	key.split(".").reduce((value, part) => value?.[part], family);

const words = {
	"common.newTab": common.newTab,
	"source.pages": "AWS sources",
	...Object.fromEntries(
		[
			"Jan",
			"Feb",
			"Mar",
			"Apr",
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep",
			"Oct",
			"Nov",
			"Dec",
		].map((month) => ["month." + month.toLowerCase(), month]),
	),
};
const preparedLocale = [
	"const words = " + JSON.stringify(words) + ";",
	"export const readRawWord = (key) => words[key];",
	"export const renderWord = readRawWord;",
	"export const renderLabelledWord = (key) => readRawWord(key);",
].join("\n");

export const buildStaticSourceModuleReader = (site, replacements = {}) =>
	buildSourceModuleReader({
		replacements: {
			...replacements,
			[`src/${site}/build/content/locales.mjs`]: preparedLocale,
		},
	});
