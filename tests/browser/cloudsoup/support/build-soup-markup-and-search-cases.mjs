import assert from "node:assert/strict";

export const buildSoupMarkupAndSearchCases = ({
	send,
	tab,
	page,
	url,
	s3: S3,
	paintedReading,
	visit,
	minActionHeight: caseMinActionHeight,
	checkAddressedSearch,
	storage: caseStorage,
	viewport,
}) => [
	{
		name: "With scripts off the main, a claim and About are painted",
		async run() {
			await send(tab, "Emulation.setScriptExecutionDisabled", {
				value: true,
			});
			try {
				await page.open(url(S3));
				assert.ok(
					await page.read(
						() => !document.documentElement.classList.contains("script-ready"),
					),
				);
				assert.ok(
					await page.read(paintedReading, "main", true),
					"The scripts-off main is hidden",
				);
				assert.ok(
					await page.read(paintedReading, ".definitions .claim", true),
					"The scripts-off claim is hidden",
				);
				await page.open(url("index.html#ab-facts"));
				assert.ok(
					await page.read(paintedReading, "#about[open]:not(:modal) #ab-facts"),
					"The scripts-off About bookmark did not land",
				);
				assert.ok(
					await page.read(
						paintedReading,
						"#about[open]:not(:modal) [data-part=facts] p",
						true,
					),
					"The scripts-off About text is hidden",
				);
				assert.equal(
					await page.read(() =>
						document.querySelector("#about [data-do=close]").checkVisibility(),
					),
					false,
				);
			} finally {
				await send(tab, "Emulation.setScriptExecutionDisabled", {
					value: false,
				});
			}
		},
	},
	{
		name: "The four S3 kind tabs fit and match their plates",
		async run() {
			await visit(S3);
			const expected = ["rules", "parts", "choose", "cost"];
			const tabs = await page.read(() =>
				[...document.querySelectorAll(".marks a[data-kind]")].map(
					(activeTab) => {
						const kind = activeTab.dataset.kind;
						const heading = document.querySelector(
							`.panel[data-kind="${kind}"] h2`,
						);
						const face = getComputedStyle(activeTab);
						const shape = (element) => {
							const style = getComputedStyle(
								element.querySelector(".mark"),
								"::before",
							);
							return [
								style.backgroundColor,
								style.borderRadius,
								style.clipPath,
								style.transform,
							].join(" ");
						};
						const rect = activeTab.getBoundingClientRect();
						return {
							kind,
							height: rect.height,
							radius: face.borderRadius,
							fits: rect.left >= 0 && rect.right <= innerWidth,
							matches: Boolean(
								heading &&
									activeTab.hash === `#${heading.closest(".panel").id}` &&
									activeTab.textContent.trim() === heading.textContent.trim() &&
									face.backgroundColor ===
										getComputedStyle(heading).backgroundColor &&
									shape(activeTab) === shape(heading),
							),
						};
					},
				),
			);
			assert.deepEqual(
				tabs.map((activeTab) => activeTab.kind),
				expected,
			);
			assert.ok(
				tabs.every(
					(activeTab) =>
						activeTab.matches &&
						activeTab.fits &&
						activeTab.height >= caseMinActionHeight &&
						activeTab.height === tabs[0].height &&
						activeTab.radius === tabs[0].radius,
				),
			);
		},
	},
	{
		name: "Opening an addressed search focuses its field and paints the settled state",
		async run() {
			await checkAddressedSearch();
		},
	},
	{
		name: "Typing a mixed search paints both kinds of result and Enter follows the card",
		async run() {
			await visit(caseStorage);
			if (viewport === "phone") await page.pointer("#search-open");
			else await page.read(() => document.querySelector("#find").focus());
			await tab.send("Input.insertText", { text: "data pipeline" });
			await page.until(
				() =>
					document.querySelector("#drop").dataset.partState === "ready" &&
					document.querySelector("#search-status").textContent.trim(),
				"The mixed search did not finish",
			);
			const observed = await page.read(() => {
				const link = document.querySelector(
					'#no-cards a:has([data-label="source.cloudSunset"])',
				);
				const card = document.querySelector("#results a.overview-service-link");
				return {
					visible: Boolean(card?.checkVisibility() && link?.checkVisibility()),
					announced: document
						.querySelector("#search-status")
						.textContent.includes("AWS Data Pipeline"),
				};
			});
			assert.deepEqual(observed, {
				visible: true,
				announced: true,
			});
			await page.read(() => {
				for (const link of document.querySelectorAll(
					"#results a.overview-service-link, #no-cards a",
				)) {
					link.addEventListener(
						"click",
						(event) => {
							event.preventDefault();
							document.body.dataset.selected =
								event.currentTarget.textContent.trim();
						},
						{ once: true },
					);
				}
			});
			await tab.key("Enter");
			assert.equal(
				await page.read(() => document.body.dataset.selected),
				"Amazon MWAA",
			);
		},
	},
];
