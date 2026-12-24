import assert from "node:assert/strict";
import { it } from "node:test";
import {
	requireSourceAddress,
	resolveSourcePageAddress,
} from "../../../../src/shared/sources/source-addresses.mjs";

it("drops a fragment from an AWS page while preserving its query and non-AWS targets", () => {
	assert.deepEqual(
		[
			"https://docs.aws.amazon.com/services?lang=en#setup",
			"//made.amazonaws.com.cn/path#part",
			"https://repost.aws/article#section",
			"https://docs.aws.amazon.com.example.test/page#anchor",
			"/page#anchor",
			"https://docs.aws.amazon.com/page",
		].map(resolveSourcePageAddress),
		[
			"https://docs.aws.amazon.com/services?lang=en",
			"//made.amazonaws.com.cn/path",
			"https://repost.aws/article",
			"https://docs.aws.amazon.com.example.test/page#anchor",
			"/page#anchor",
			"https://docs.aws.amazon.com/page",
		],
	);
});

it("allows a relative or web address and names input that cannot be a source address", () => {
	assert.equal(requireSourceAddress("../guide.html"), "../guide.html");
	assert.equal(
		requireSourceAddress("https://example.test/a"),
		"https://example.test/a",
	);

	for (const address of [
		"",
		"docs page",
		"file:guide.html",
		"guide\\file",
		null,
	]) {
		assert.throws(() => resolveSourcePageAddress(address), {
			message: `Invalid source address ${address}`,
		});
		assert.throws(() => requireSourceAddress(address), {
			message: `Invalid source address ${address}`,
		});
	}
});
