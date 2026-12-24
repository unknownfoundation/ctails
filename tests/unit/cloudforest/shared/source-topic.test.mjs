// Identify every card in a source row for a comparison question.

import assert from "node:assert/strict";
import { it } from "node:test";
import { readSiteWord } from "../../../../src/cloudforest/build/content/locales.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { renderSourceRow } from "../../../../src/cloudforest/shared/source-topic.mjs";
import { formatHtmlText } from "../../../../src/shared/markup/escape.mjs";
import { renderSourceLinks } from "../../../../src/shared/sources/source-links.mjs";

const AMAZON_S3_EBS_AWS_PATTERN = />Amazon S3<.*>Amazon EBS<.*>AWS page</;

readPageInputs();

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
		[...markup.matchAll(/target="_blank" rel="noopener noreferrer"/g)].length,
		3,
	);
	assert.equal([...markup.matchAll(/class="source-link"/g)].length, 3);
});

it("an absent AWS source leaves both available Cloud Soup links intact", () => {
	const markup = renderSourceRow(
		{
			page: {
				soup: [
					"../cloudsoup/storage/amazon-s3/index.html",
					"../cloudsoup/storage/amazon-ebs/index.html",
				],
				soupNames: ["Amazon S3", "Amazon EBS"],
				sources: [],
			},
		},
		{
			formatWord: readSiteWord,
			hasWord: () => true,
			escape: formatHtmlText,
			render: renderSourceLinks,
		},
	);
	assert.equal([...markup.matchAll(/class="source-link"/g)].length, 2);
	assert.ok(markup.includes(">Amazon S3<"));
	assert.ok(markup.includes(">Amazon EBS<"));
	assert.equal(markup.includes(">AWS page<"), false);
});
