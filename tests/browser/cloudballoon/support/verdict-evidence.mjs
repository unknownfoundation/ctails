import assert from "node:assert/strict";

export const VERDICT_QUESTIONS = [
	"screen=question&state=right",
	"screen=question&state=wrong",
	"screen=question&state=time-up",
];

const CHOICES_PER_QUESTION = 3;

const S3_CARD = "../cloudsoup/storage/amazon-s3/index.html";

const S3_PAGES = "https://docs.aws.amazon.com/AmazonS3/latest/userguide/";

const CHOICES = {
	notifications: [
		"Sends notifications when certain events happen in an S3 bucket",
		"EventNotifications.html",
	],
	replication: [
		"Copies objects asynchronously to buckets in the same or other Regions or accounts",
		"replication.html",
	],
	website: [
		"Built to speed distant transfers into general purpose buckets through Amazon CloudFront edge locations",
		"transfer-acceleration.html",
	],
};

const readVerdict = () => {
	const card = document.querySelector(".is-current");
	return {
		choices: [...card.querySelectorAll(".choices > li")].map((row) => {
			const button = row.querySelector(".choice");
			const reason = row.querySelector(".choice-say");
			const sources = [...row.querySelectorAll(".source-link")];
			return {
				id: button.dataset.choice.split("-").at(-1),
				reason: reason?.textContent,
				followsReason: reason
					? sources.every((link) =>
							Boolean(
								(Math.floor(
									reason.compareDocumentPosition(link) /
										Node.DOCUMENT_POSITION_FOLLOWING,
								) %
									2) *
									Node.DOCUMENT_POSITION_FOLLOWING,
							),
						)
					: false,
				citations: sources
					.filter((link) => !link.hasAttribute("data-web-search"))
					.map((link) => link.getAttribute("href")),
				webSearch: sources.filter((link) =>
					link.hasAttribute("data-web-search"),
				).length,
			};
		}),
		common: Boolean(card.querySelector(".verdict-explanation")),
	};
};

export const assertVerdictEvidence = async (readView) => {
	for (const query of VERDICT_QUESTIONS) {
		const { choices, common } = await readView(query, readVerdict);
		assert.deepEqual(
			choices.map(({ id, reason }) => [id, reason]),
			choices.map(({ id }) => [id, CHOICES[id][0]]),
			`${query} reasons belong to their choices`,
		);
		assert.equal(choices.length, CHOICES_PER_QUESTION, query);
		assert.deepEqual(
			choices.map(({ citations }) => citations),
			choices.map(({ id }) => [S3_CARD, S3_PAGES + CHOICES[id][1]]),
			`${query} own citations`,
		);
		assert.deepEqual(
			choices.map(({ webSearch }) => webSearch),
			choices.map(({ id }) => Number(id === "notifications")),
			query,
		);
		assert.ok(
			choices.every((choice) => choice.followsReason),
			query,
		);
		assert.equal(common, false, `${query} has no common explanation`);
	}
};
