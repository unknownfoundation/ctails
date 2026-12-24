// The missed-card review names the AWS guide and any section linked by the card.
export function resolveSourceTopic(
	linkAddress,
	formatWord,
	knows = () => true,
) {
	const url = new URL(linkAddress);
	const path = url.pathname
		.slice(1)
		.replace("/latest/", "/")
		.replace(/\.html$/, "");
	const formatWordKeySegment = (part) =>
		part
			.replace(/^[A-Z]/, (letter) => letter.toLowerCase())
			.replace(/[-/_]([a-zA-Z0-9])/g, (_match, letter) => letter.toUpperCase());
	const page = "source.pages." + formatWordKeySegment(path);
	const section =
		url.hash && "source.sections." + formatWordKeySegment(url.hash.slice(1));
	if (!knows(page)) return null;
	if (!section || !knows(section)) return formatWord(page);
	return formatWord("link.section", {
		page: formatWord(page),
		section: formatWord(section),
	});
}

export function renderSourceRow(
	card,
	{
		formatWord,
		hasWord,
		escape: formatHtmlText,
		render,
		webSearch,
		large = false,
	},
) {
	const {
		soup,
		soupNames,
		sources: [address],
	} = card.page;
	const cards = [...new Set(soupNames)].map((name) => ({
		name,
		address: soup[soupNames.indexOf(name)],
	}));
	const name =
		resolveSourceTopic(address, formatWord, hasWord) ??
		formatWord("common.awsPage");
	return render({
		cards,
		awsPage: { address, name },
		webSearch,
		large,
		word: formatWord,
		escape: formatHtmlText,
	});
}
