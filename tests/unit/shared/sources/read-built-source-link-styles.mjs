import { readFileSync } from "node:fs";

export const SOURCE_LINK_STYLESHEETS = {
	cloudballoon: ["dist/cloudballoon/cloudballoon.css"],
	cloudforest: ["cloudforest", "components", "screens", "table"].map(
		(name) => "dist/cloudforest/" + name + ".css",
	),
	cloudsoup: ["dist/cloudsoup/cloudsoup.css"],
	cloudsunset: ["dist/cloudsunset/cloudsunset.css"],
};

export const readBuiltSourceLinkStyles = (paths) =>
	paths
		.map((path) =>
			readFileSync(new URL("../../../../" + path, import.meta.url), "utf8"),
		)
		.join("\n")
		.replace(/\/\*[\s\S]*?\*\//g, " ");
