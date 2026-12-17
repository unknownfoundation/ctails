// The host's front door uses the same two words, face and paper as Cloud Soup.
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { readFamilyWord } from "../../../src/shared/build/words.mjs";

export const renderRootPage = (
	root,
	{ home, generator, product, words, styles },
	readWord = readFamilyWord,
) => {
	const name = words
		.map((key) => {
			const word = readWord(key, root);

			if (!word) throw new Error(`missing family word: ${key}`);

			return formatHtmlText(word);
		})
		.join(" ");

	return `<!doctype html>
<html lang="en" data-product="${formatHtmlText(product)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="${formatHtmlText(generator)}">
<meta http-equiv="refresh" content="0; url=${formatHtmlText(home)}">
<title>${name}</title>
${styles.map((href) => `<link rel="stylesheet" href="${formatHtmlText(href)}">`).join("\n")}
</head>
<body><main class="overview"><a href="${formatHtmlText(home)}">${name}</a></main></body>
</html>
`;
};
