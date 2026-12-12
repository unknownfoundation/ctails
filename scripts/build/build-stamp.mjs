// Only the product build entry points import the publish inputs. Renderers also serve unstamped specimens.
import { readFileSync } from "node:fs";

const { version } = JSON.parse(
	readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);
if (typeof version !== "string" || !version)
	throw new Error("package.json must name the site version");

export const buildStamp = {
	buildVersion: version,
	buildDate: process.env.SITE_BUILD_DATE,
	buildCommit: process.env.SITE_BUILD_COMMIT,
};
