// The bar provides the banner landmark because the product masthead belongs inside the main region.
import { buildSourceFileReader } from "./source-files.mjs";
import { posix } from "node:path";
import { formatHtmlText } from "../markup/escape.mjs";
import { writeBuildProblem } from "./problems.mjs";
import { readFamilyWord } from "./words.mjs";
import { FAMILY_OUTPUT_FOLDER } from "./places.mjs";

const pageFile = /\.html$/;
const comment = /<!--[\s\S]*?-->\s*/g;
const address = /(href|src)="([^"]+)"/g;
const kept = /^(?:[a-z]+:|#)/i;
// Preserve template spacing around localized text.
const word =
	/(<([a-z]+)\b[^>]*?) data-word="([^"]+)"([^>]*>)(\s*)([^<]*?)(\s*)(<\/\2>)/g;
const aria = / aria-label="[^"]*" data-word-aria="([^"]+)"/g;
const wordPartPattern = /^(.+):(first|rest)$/;
const holdsParts =
	/(<[a-z]+\b[^>]*?)(>\s*<[a-z]+\b[^>]*\bdata-word="([^"\s:]+):first")/g;
const SPACE = " ";

const readPageOwner = (path) => path.split("/")[0];

const formatBarWords = (mark) => {
	return mark
		.split(SPACE)
		.map((key) => {
			const [, whole, part] = wordPartPattern.exec(key) || [undefined, key];
			const familyWord = readFamilyWord(whole);

			if (familyWord === undefined) {
				writeBuildProblem(
					`the bar names the word "${whole}", which the family's locales do not hold`,
				);

				return "";
			}
			if (!part) return familyWord;

			const spaceIndex = familyWord.indexOf(SPACE);

			return part === "first"
				? familyWord.slice(0, spaceIndex)
				: familyWord.slice(spaceIndex + 1);
		})
		.join(SPACE);
};

const renderBarWords = ({ open, mark, close, before, used }) => {
	const keys = mark.split(SPACE);

	if (!used || keys.some((key) => wordPartPattern.test(key)))
		return `${open}${close}${before}${formatHtmlText(formatBarWords(mark))}`;
	for (const key of keys) used.add(key);
	if (keys.length === 1)
		return `${open} data-label="${formatHtmlText(mark)}"${close}${before}${formatHtmlText(formatBarWords(mark))}`;

	return `${open}${close}${before}${keys.map((key) => `<span data-label="${formatHtmlText(key)}">${formatHtmlText(formatBarWords(key))}</span>`).join(SPACE)}`;
};

const renderBar = (page, { banner = false, used = null, templatePath }) => {
	let current = 0;
	const renderPartLabel = (all, open, ...captures) => {
		if (!used) return all;

		const [rest, key] = captures;

		used.add(key);

		return `${open} data-label="${formatHtmlText(key)}"${rest}`;
	};
	const markup = buildSourceFileReader()
		.read(templatePath, "utf8")
		.replace(comment, "")
		.replace(holdsParts, renderPartLabel)
		.replace(
			aria,
			(_all, mark) => ` aria-label="${formatHtmlText(formatBarWords(mark))}"`,
		)
		.replace(
			/ data-word-link-address="([^"]+)"/g,
			(_all, key) => ` href="${formatHtmlText(formatBarWords(key))}"`,
		)
		.replace(word, (_all, open, ...captures) => {
			// Splitting a name across spans can leave a trailing gap in the template.
			const [_tag, mark, close, space, text, after, end] = captures;
			const before = text ? space : "";

			return `${renderBarWords({ open, mark, close, before, used })}${text ? after : space}${end}`;
		})
		.replace(address, (all, attribute, url) => {
			if (kept.test(url)) return all;

			const target = posix.join(FAMILY_OUTPUT_FOLDER, url);
			const relativeAddress = posix.relative(page, target);

			if (
				attribute === "href" &&
				pageFile.test(target) &&
				readPageOwner(target) === readPageOwner(page)
			) {
				current++;

				return `href="${relativeAddress}" aria-current="page"`;
			}
			if (attribute === "href" && pageFile.test(target)) {
				const label = formatBarWords(
					`masthead.cloud bar.products.${readPageOwner(target)}`,
				);

				return `href="${relativeAddress}" aria-label="${formatHtmlText(label)}"`;
			}

			return `${attribute}="${relativeAddress}"`;
		});

	if (current !== 1)
		writeBuildProblem(`the bar names this page ${current} times`);

	return banner ? `<header>\n${markup.trim()}\n</header>` : markup.trim();
};

export { renderBar };
