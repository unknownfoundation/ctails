import { expect, test } from "@playwright/test";
import { openSourceModulePage } from "../support/source-module-page.mjs";

const binding = new URL(
	"../../../../src/shared/windows/bind-notices.mjs",
	import.meta.url,
);

const markup = `
	<style>.page-notice { position: fixed; inset: auto 0 0; }</style>
	<button id="start">Show notice</button>
	<button id="during">Open and show notice</button>
	<button id="open">Open window</button>
	<dialog id="window"><button id="dismiss">Close window</button><button id="show-menu">Show menu</button>
		<div id="menu" popover><p>Menu</p></div>
	</dialog>
	<output id="placement"></output>
	<div id="page-notices">
		<div class="page-notice" popover="manual">
			<p class="notice-words"></p>
			<div><button data-notice-retry>Retry</button><button class="notice-close">Dismiss error</button></div>
			<button data-notice-acknowledge>OK</button>
		</div>
		<div role="alert"></div><div role="status"></div>
	</div>`;

const script = `
	import { bindNotices } from "/binding.mjs";
	const notices = bindNotices(document);
	const host = document.querySelector("#page-notices");
	const dialog = document.querySelector("#window");
	const show = () => notices.show({ owner: "fixture", words: "Changes saved" });
	document.querySelector("#start").onclick = show;
	document.querySelector("#open").onclick = () => dialog.showModal();
	document.querySelector("#during").onclick = () => {
		dialog.showModal();
		show();
		document.querySelector("#placement").value = host.parentElement.id || "page";
	};
	document.querySelector("#show-menu").onclick = () => document.querySelector("#menu").showPopover();
	document.querySelector("#dismiss").onclick = () => dialog.close();`;

test.beforeEach(({ page }) =>
	openSourceModulePage({ page, source: binding, markup, script }),
);

test("renders a notice inside a native dialog in the same turn that opens it", async ({
	page,
}) => {
	await page.getByRole("button", { name: "Open and show notice" }).click();
	await expect(page.locator("#placement")).toHaveText("window");
	await expect(
		page.locator("dialog:modal .page-notice:popover-open"),
	).toContainText("Changes saved");
});

test("an open notice follows the native modal and stays usable after it closes", async ({
	page,
}) => {
	await page.getByRole("button", { name: "Show notice", exact: true }).click();
	await expect(
		page.locator("body > #page-notices .page-notice:popover-open"),
	).toBeVisible();
	await page.getByRole("button", { name: "Open window" }).click();
	await expect(
		page.locator("dialog:modal > #page-notices .page-notice:popover-open"),
	).toBeVisible();
	await page.getByRole("button", { name: "Show menu" }).click();
	await expect(page.locator("#menu:popover-open")).toBeVisible();
	await expect(
		page.locator("dialog:modal > #page-notices .page-notice:popover-open"),
	).toContainText("Changes saved");
	await page.getByRole("button", { name: "Close window" }).click();
	await expect(
		page.locator("body > #page-notices .page-notice:popover-open"),
	).toBeVisible();
	await page.getByRole("button", { name: "OK", exact: true }).click();
});
