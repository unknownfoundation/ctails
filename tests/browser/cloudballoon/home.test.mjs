// Open the cloudballoon home and record its axe findings.
import { test } from "@playwright/test";
import { checkHome } from "../shared/smoke/home.mjs";

test("cloudballoon home opens and can be scanned with axe", ({
	page,
}, testInfo) => checkHome("cloudballoon", page, testInfo));
