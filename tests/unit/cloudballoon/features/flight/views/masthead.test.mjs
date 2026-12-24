import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderLargeMasthead,
	renderSmallMasthead,
} from "../../../../../../src/cloudballoon/features/flight/views/masthead.mjs";

it("draws the supplied large logo and keeps the small masthead a home link with the named logo file", () => {
	const T = (key) => (key === "site.masthead" ? "{cloud} {product}" : key);
	const large = renderLargeMasthead({ logo: "<svg></svg>", T });
	const small = renderSmallMasthead({
		logoAddress: "logo.svg",
		T,
	});
	assert.match(
		large,
		/<h1 class="masthead-content" id="home-h" tabindex="-1"><svg><\/svg>/,
	);
	assert.match(
		small,
		/href="index.html"><img class="masthead-logo" src="logo.svg" alt="" width="40" height="40">/,
	);
	for (const markup of [large, small])
		assert.match(markup, /data-label="site.masthead"/);
});
