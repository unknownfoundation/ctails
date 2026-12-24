// Open the cloudsoup home and record its axe findings.
import { test } from "@playwright/test";
import { checkHome } from "../shared/smoke/home.mjs";

test("cloudsoup home opens and can be scanned with axe", ({ page }, testInfo) =>
	checkHome("cloudsoup", page, testInfo));
