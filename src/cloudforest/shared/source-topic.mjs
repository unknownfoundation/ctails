// The missed-card review names the AWS guide and any section linked by the card.
import { buildAnswerSourceLinks } from "../../shared/sources/source-policy.mjs";

const htmlSuffixPattern = /\.html$/;

const initialCapitalPattern = /^[A-Z]/;

const formatWordKeySegment = (part) =>
	part
		.replace(initialCapitalPattern, (letter) => letter.toLowerCase())
		.replace(/[-/_]([a-zA-Z0-9])/g, (_match, letter) => letter.toUpperCase());

const resolveSourceTopic = (linkAddress, formatWord, knows) => {
	const url = new URL(linkAddress);
	const path = url.pathname
		.slice(1)
		.replace("/latest/", "/")
		.replace(htmlSuffixPattern, "");
	const page = `source.pages.${formatWordKeySegment(path)}`;
	const section =
		url.hash && `source.sections.${formatWordKeySegment(url.hash.slice(1))}`;
	if (!knows(page)) return null;
	if (!(section && knows(section))) return formatWord(page);
	return formatWord("link.section", {
		page: formatWord(page),
		section: formatWord(section),
	});
};

export const renderSourceRow = (
	card,
	{
		formatWord,
		hasWord,
		escape: formatHtmlText,
		render,
		webSearch,
		large = false,
	},
) => {
	const {
		soup,
		soupNames,
		sources: [address],
	} = card.page;
	const cards = [...new Set(soupNames)].map((soupName) => ({
		name: soupName,
		address: soup[soupNames.indexOf(soupName)],
	}));
	const awsPage = address
		? {
				address,
				name:
					resolveSourceTopic(address, formatWord, hasWord) ??
					formatWord("common.awsPage"),
			}
		: undefined;
	return render({
		sources: buildAnswerSourceLinks({ cards, awsPage }),
		webSearch,
		large,
		word: formatWord,
		escape: formatHtmlText,
	});
};
