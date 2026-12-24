import {
	journeyCaseNames,
	registerJourneys,
} from "../../shared/support/register-journeys.mjs";
import {
	registerAddressCases,
	registerInterfaceWords,
	registerKeyStates,
} from "../../shared/support/register-pages.mjs";

await registerKeyStates("cloudforest");
await registerInterfaceWords("cloudforest");
await registerAddressCases("cloudforest", journeyCaseNames("cloudforest"));
await registerJourneys("cloudforest", "page-facts");
