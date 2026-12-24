// Separate keys can share wording when they name different things.
export const DUPLICATE_WORD_LENGTH = 50;

export const QUOTED_TEXT_LENGTH = 40;

export const SEPARATE_WORD_GROUPS = [
	{
		keys: ["family:about.foot.button", "cloudforest:about.title"],
		why: "the shared and Forest footers label the same About control through their own keys",
	},
	{
		keys: ["family:about.parts.maker.contact", "cloudforest:about.gaps.maker"],
		why: "Cloud Forest's dialog names its gaps by its own parts",
	},
	{
		keys: ["family:question.right", "cloudforest:score.right"],
		why: "a quiz's count, and a line of a game's score, written from the score's keys",
	},
	{
		keys: ["family:row.arrow", "cloudsoup:panel.scrollArrow"],
		why: "Sunset points to a replacement and Soup cues horizontal table scrolling",
	},
	{
		keys: ["cloudballoon:answer.openMark", "cloudforest:review.sign.gain"],
		why: "expand an answer disclosure, and add points to a score",
	},
	{
		keys: ["cloudballoon:answer.closeMark", "cloudforest:review.sign.loss"],
		why: "collapse an answer disclosure, and subtract points from a score",
	},
	{
		keys: ["cloudforest:setup.next", "cloudsoup:steps.next"],
		why: "two controls, each moving on in its own place",
	},
	{
		keys: ["cloudforest:tool.rules", "cloudsoup:panel.rules"],
		why: "a game's rules, and a service's rules on AWS",
	},
];
