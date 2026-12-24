const AWS = {
	trademark_guidelines: "https://aws.test/marks",
	documentation_licence: "https://licence.test/by-sa",
	architecture_icons: "https://aws.test/icons",
};

const ABOUT = { parts: { unofficial: { text: "Unofficial." } } };

const CREDITS = {
	awsMarks: "AWS’s marks:",
	trademarkGuidelines: "Marks",
	textLicence: "Text is under",
	ownLicence: "CC BY-SA 4.0",
	licence: "CC BY-SA 4.0 (opens a new tab)",
	codeLicence: "MIT",
	iconsUse: "Icon",
};

const ATTRIBUTION = { documentationLicence: "Text is under" };

const COMMON = { newTab: "(opens a new tab)" };

const WORDS = {
	about: ABOUT,
	credits: CREDITS,
	attribution: ATTRIBUTION,
	common: COMMON,
};

const LOCALES = Object.fromEntries(
	Object.entries(WORDS).map(([name, value]) => [
		`src/shared/locales/${name}.json`,
		value,
	]),
);

const NOTICES = {
	unofficial: '<p data-notice="unofficial">Unofficial.</p>',
	marks: `<p data-notice="marks">AWS’s marks: <a href="${AWS.trademark_guidelines}">Marks</a></p>`,
	text: `<p data-notice="text-licence">Text is under <a href="${AWS.documentation_licence}">CC BY-SA 4.0 (opens a new tab)</a></p>`,
	code: '<p data-notice="code-licence">MIT</p>',
	icons: `<p data-notice="icons"><a href="${AWS.architecture_icons}">Icons</a></p>`,
};

const FOUR = [
	NOTICES.unofficial,
	NOTICES.marks,
	NOTICES.text,
	NOTICES.code,
].join("");

const buildWord = (key) =>
	key.split(".").reduce((value, part) => value?.[part], WORDS);

export { AWS, FOUR, NOTICES, LOCALES, buildWord };
