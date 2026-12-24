import { LOOK_PREVIEW } from "../../../../scripts/shared/browser-preview/settings.mjs";
import { loadPreviewPage as openPreview } from "../../../../scripts/shared/browser-preview/load-preview-page.mjs";
import { browser } from "./browser-session.mjs";

export const loadPreviewPage = (portOption) =>
	openPreview(portOption, LOOK_PREVIEW, browser);
