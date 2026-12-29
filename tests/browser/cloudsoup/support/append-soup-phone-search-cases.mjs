import assert from "node:assert/strict";

const buildFieldRimClearCloseHaveCases = ({
	page,
	url,
	caseStorage,
	sameSearchRow,
	caseMinActionHeight,
	reachablePoint,
	pressBottom,
	tab,
	visit,
	key,
}) => [
	{
		name: "the field rim, Clear and Close have equal heights in each search state with a query",
		async run() {
			for (const query of ["s3", "elastic%20disaster%20recovery", "qldb"]) {
				await page.open(url(`${caseStorage}?search=${query}`));
				await page.until(
					() =>
						Boolean(
							document.querySelector("#search-status")?.textContent.trim(),
						),
					"Search did not return a result",
				);
				assert.ok(
					await page.read(sameSearchRow),
					"The field rim and buttons differ in height or alignment",
				);
				assert.equal(
					await page.read(
						() =>
							document.querySelector("#search .field").getBoundingClientRect()
								.height,
					),
					caseMinActionHeight,
				);
				assert.equal(
					await page.read(
						() =>
							document.querySelector("#find-clear").getBoundingClientRect()
								.height,
					),
					caseMinActionHeight,
				);
				await page.until(
					reachablePoint,
					"Search Close is covered",
					"#search-close",
				);
				await pressBottom({ tab, page, selector: "#find-clear" });
				await page.until(
					() =>
						!document.querySelector("#find").value &&
						document.activeElement.id === "find",
					"Clear did not clear and restore focus to the field",
				);
			}
		},
	},
	{
		name: "The drawer holds its exit, wraps Tab and closes by Escape and pointer",
		async run() {
			const address = `${caseStorage}?dialog=areas`;
			const open = async () => {
				await visit(address);
				await page.until(
					() =>
						Boolean(
							document.querySelector(
								"#drawer[role=dialog][aria-modal=true] #side.open",
							),
						),
					"The drawer did not open",
				);
				assert.ok(
					await page.read(() => {
						const drawer = document
							.querySelector("#services")
							.closest("[role=dialog][aria-modal=true]");
						return (
							drawer?.contains(document.querySelector("#side")) &&
							document.querySelector("#search-open").inert &&
							document.querySelector("main").inert
						);
					}),
				);
			};
			const closed = () =>
				page.until(
					() =>
						!document.querySelector("#side.open") &&
						document.activeElement.id === "services" &&
						!document.querySelector("#search-open").inert,
					"The drawer did not close and restore the top bar",
				);
			await open();
			await page.until(
				reachablePoint,
				"The drawer exit is covered or offscreen",
				"#services",
			);
			await page.read(() => document.querySelector("#services").focus());
			await key(tab, "Tab", { shift: true });
			assert.ok(
				await page.read(() =>
					document.querySelector("#side").contains(document.activeElement),
				),
			);
			await key(tab, "Tab");
			assert.equal(
				await page.read(() => document.activeElement.id),
				"services",
			);
			await key(tab, "Escape");
			await closed();
			await open();
			await pressBottom({ tab, page, selector: "#services" });
			await closed();
		},
	},
];

const buildFourTabsTheirFocusRingCases = ({
	paintWidth,
	tab,
	caseNarrowView,
	visit,
	s3,
	key,
	page,
	reachablePoint,
	casePhoneView,
}) => [
	{
		name: "The four tabs and their focus ring stay reachable at 320 pixels",
		async run() {
			await paintWidth({
				tab,
				width: caseNarrowView[0],
				height: caseNarrowView[1],
				mobile: caseNarrowView[2],
			});
			try {
				await visit(s3);
				// :focus-visible follows the last input: a script's focus draws the ring only after a key was pressed
				await key(tab, "Tab");
				for (const kind of ["rules", "parts", "choose", "cost"]) {
					const selector = `.marks a[data-kind="${kind}"]`;
					await page.read(
						(sel) => document.querySelector(sel).focus(),
						selector,
					);
					await page.until(
						reachablePoint,
						"A focused narrow tab is clipped",
						selector,
					);
					assert.ok(
						await page.read((sel) => {
							const activeTab = document.querySelector(sel);
							const style = getComputedStyle(activeTab);
							const bounds = activeTab.getBoundingClientRect();
							const extent =
								parseFloat(style.outlineOffset) +
								parseFloat(style.outlineWidth);
							return (
								style.outlineColor === "rgb(0, 0, 0)" &&
								style.outlineStyle === "solid" &&
								extent > 0 &&
								bounds.left - extent >= 0 &&
								bounds.right + extent <= innerWidth &&
								bounds.top - extent >= 0 &&
								bounds.bottom + extent <= innerHeight
							);
						}, selector),
						"The black focus ring must stay within the narrow viewport",
					);
				}
			} finally {
				await paintWidth({
					tab,
					width: casePhoneView[0],
					height: casePhoneView[1],
					mobile: casePhoneView[2],
				});
			}
		},
	},
];

export const appendSoupPhoneSearchCases = ({
	viewport,
	cases,
	page,
	url,
	storage: caseStorage,
	sameSearchRow,
	minActionHeight: caseMinActionHeight,
	reachablePoint,
	pressBottom,
	tab,
	visit,
	key,
	paintWidth,
	narrowView: caseNarrowView,
	s3: S3,
	phoneView: casePhoneView,
}) => {
	if (viewport === "phone")
		cases.push(
			...buildFieldRimClearCloseHaveCases({
				page,
				url,
				caseStorage,
				sameSearchRow,
				caseMinActionHeight,
				reachablePoint,
				pressBottom,
				tab,
				visit,
				key,
			}),
			...buildFourTabsTheirFocusRingCases({
				paintWidth,
				tab,
				caseNarrowView,
				visit,
				s3: S3,
				key,
				page,
				reachablePoint,
				casePhoneView,
			}),
		);
};
