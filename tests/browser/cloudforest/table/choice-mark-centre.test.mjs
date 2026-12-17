import { registerChoiceMarkObservations } from "./choice-mark-observations.mjs";

if (!process.env.CTALES_PLAYWRIGHT) registerChoiceMarkObservations();
