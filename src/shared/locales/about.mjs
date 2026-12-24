export default {
	_: "The shared About text keeps the same section order across the four products, with descriptions and facts for each product where needed.",
	order: ["what", "facts", "privacy", "unofficial", "licences", "maker"],
	parts: {
		what: {
			title: "What this is",
			cloudsoup:
				"Cloud Soup is a reference of AWS services: what each one is, when to choose it, and what it is not.",
			cloudballoon:
				"Cloud Balloon is a quiz on AWS services, built from the cards of Cloud Soup.",
			cloudforest:
				"Cloud Forest is a set of card games on AWS services for one to four players at one screen.",
			cloudsunset:
				"Cloud Sunset lists the AWS services that are closing, have closed or changed name: when each ends and where to move.",
		},
		facts: {
			title: "Where the facts come from",
			text: "Every fact comes from AWS’s documentation, and each card or entry links the page it stands on. The date on a card or a list is the day it was last checked against that page. AWS changes its services often, so where this site and AWS differ, AWS is right.",
			cloudsunsetSources:
				"This list rests on AWS’s own public pages, and an entry links its page where it is known. The date on the list is the day it was last checked. AWS changes its services often, so where this site and AWS differ, AWS is right.",
			cloudsunset:
				"If you run workloads on AWS, the AWS Health dashboard of your own account lists the changes that apply to you; where its dates differ from this page, trust AWS Health.",
		},
		privacy: {
			title: "Privacy",
			text: "No cookies, no analytics, no accounts. Nothing you do here is sent anywhere.",
			cloudballoon:
				"Questions you answer right stay in this browser. Questions you have yet to answer right come first.",
			cloudforest:
				"Typed names and the cards you answered right stay in this browser, as does a game in progress for two weeks after its last move. New game starts from the default table settings.",
		},
		unofficial: {
			title: "Unofficial",
			text: "This site is not affiliated with, endorsed by or sponsored by Amazon Web Services. AWS’s names, marks and icons belong to AWS. The site is provided as it is, for learning; it is not professional advice.",
		},
		licences: {
			title: "Licences and credits",
		},
		maker: {
			title: "Who makes it",
		},
	},
	foot: {
		_: "The three lines of every product’s foot, the disclaimer first, the address the maker’s line links, and the button that opens the dialog.",
		lines: [
			"Unofficial, not affiliated with Amazon Web Services",
			"No cookies, no analytics",
			"Made by the Unknown Foundation",
		],
		build: "{date} · {commit}",
		makerAddress: "https://github.com/unknownfoundation",
		button: "About this page",
		version: "v{version}",
	},
	project: "CTales",
	tagline: "Once upon a cloud...",
};
