// The host's front door uses the same two words, face and paper as Cloud Soup.
import { E } from "../../src/shared/lib/escape.mjs";
import { crossProductWord } from "./words.mjs";

const GENERATOR = '<meta name="generator" content="scripts/build/site.mjs">';
const HOME = "cloudsoup/index.html";

export function rootPage(root) {
	const name = ["masthead.cloud", "bar.products.cloudsoup"]
		.map((key) => {
			const word = crossProductWord(key, root);
			if (!word) throw new Error(`missing family word: ${key}`);
			return E(word);
		})
		.join(" ");
	return `<!doctype html>
<html lang="en" data-product="cloudsoup">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${GENERATOR}
<meta http-equiv="refresh" content="0; url=${HOME}">
<title>${name}</title>
<link rel="stylesheet" href="shared/fonts/fonts.css">
<link rel="stylesheet" href="cloudsoup/cloudsoup.css">
</head>
<body><main class="overview"><a href="${HOME}">${name}</a></main></body>
</html>
`;
}
