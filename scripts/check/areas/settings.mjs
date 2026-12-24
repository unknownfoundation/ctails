// The reference, deck and quiz share area identities, names and order so the same area leads to its own records.
import { PRODUCT_RECORDS } from "../product-records/settings.mjs";

const { reference, deck, quiz } = PRODUCT_RECORDS.roles;
export const AREA_ROLES = Object.freeze({ reference, deck, quiz });
