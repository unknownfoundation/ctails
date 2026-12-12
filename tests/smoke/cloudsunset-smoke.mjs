// Open the cloudsunset home and record its axe findings.
import { test } from "@playwright/test";
import { checkHome } from "./home.mjs";

test("cloudsunset home opens and can be scanned with axe", ({
	page,
}, testInfo) => checkHome("cloudsunset", page, testInfo));
