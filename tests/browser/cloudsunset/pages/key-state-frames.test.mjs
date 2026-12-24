import {
	journeyCaseNames,
	registerJourneys,
} from "../../shared/support/register-journeys.mjs";
import {
	registerAddressCases,
	registerInterfaceWords,
	registerKeyStates,
} from "../../shared/support/register-pages.mjs";

await registerKeyStates("cloudsunset");
await registerInterfaceWords("cloudsunset");
await registerAddressCases("cloudsunset", journeyCaseNames("cloudsunset"));
await registerJourneys("cloudsunset", "page-facts");
