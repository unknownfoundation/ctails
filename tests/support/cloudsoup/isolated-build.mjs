// Copy the inputs before the public build so each test can change its own fixture.
import {
	buildIsolatedSite,
	copyIsolatedSiteInputs,
} from "../shared/isolated-site-build.mjs";

const SITE = "cloudsoup";

export const copyIsolatedSoupInputs = (scratch, excludedNames = []) =>
	copyIsolatedSiteInputs(scratch, SITE, excludedNames);

export const buildIsolatedSoup = (scratch) => buildIsolatedSite(scratch, SITE);
