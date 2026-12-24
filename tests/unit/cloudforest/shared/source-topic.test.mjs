// Identify every card in a source row for a comparison question.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSourceRow } from "../../../../src/cloudforest/shared/source-topic.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";

const AMAZON_S3_EBS_AWS_PATTERN = />Amazon S3<.*>Amazon EBS<.*>AWS page</;

startPageInputs();

it("names each distinct service in a comparison and links the deciding AWS page", () => {
	const card = {
		page: {
			soup: [
				"../cloudsoup/storage/amazon-s3/index.html",
				"../cloudsoup/storage/amazon-ebs/index.html",
			],
			soupNames: ["Amazon S3", "Amazon EBS"],
			sources: [
				"https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html",
			],
		},
	};
	const markup = renderSourceRow(card, {
		formatWord: readSiteWord,
		hasWord: (key) => !key.startsWith("source.pages."),
		escape: formatHtmlText,
		render: renderSourceLinks,
	});
	assert.match(markup, AMAZON_S3_EBS_AWS_PATTERN);
	assert.equal(
		[...markup.matchAll(/target="_blank" rel="noopener"/g)].length,
		3,
	);
	assert.equal([...markup.matchAll(/class="source-link"/g)].length, 3);
});
