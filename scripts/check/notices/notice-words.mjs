// Notice markup combines the words the product uses for its licence and AWS credit.
const TEXT_CREDIT = Object.freeze({
	credit: "credits.textLicence",
	licence: "credits.ownLicence",
	linked: true,
	markGap: " ",
});

export const NOTICE_WORDS = Object.freeze({
	default: TEXT_CREDIT,
	products: Object.freeze({
		cloudsoup: Object.freeze({
			credit: "attribution.documentationLicence",
			licence: "credits.licence",
			linked: false,
			markGap: " ",
		}),
		cloudballoon: Object.freeze({
			...TEXT_CREDIT,
			credit: "attribution.documentationLicence",
		}),
		cloudsunset: Object.freeze({
			...TEXT_CREDIT,
			credit: "credits.documentationLicence",
			withLink: "credits.withLink",
			markGap: "",
		}),
	}),
});
