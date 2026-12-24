import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { readFixtureLocale as locale } from "./read-family-markup.mjs";

const words = {
	bar: locale("bar"),
	masthead: locale("masthead"),
	common: locale("control"),
	about: locale("about"),
};

export const readFamilyWord = (key) =>
	key
		.split(".")
		.reduce(
			(value, part) => (part === "source" ? locale("source") : value[part]),
			words,
		);

export const aboutWords = words.about;

export const readFamilyWordLabel = (key) => formatHtmlText(readFamilyWord(key));
