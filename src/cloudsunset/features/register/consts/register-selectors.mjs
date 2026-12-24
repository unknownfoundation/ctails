// Shared selectors within the register.
import {
	GROUP_GONE_BY,
	GROUP_VERSIONS,
} from "../../../consts/register-vocabulary.mjs";

export const ROW = ".row";
export const ROW_NAME = ".row-name";
export const ROW_KNOB = ".row-knob";
export const ROW_WHEN = ".row-when";
export const DATE_LABEL = ".date-label";
export const ROWS = ".rows";
export const ROW_ITEMS = `${ROWS} > li`;
export const ROWS_SHOWN = `${ROW_ITEMS}:not([hidden])`;
export const SECTION = ".sec";
export const SUBGROUP = ".sub";
export const SUBGROUP_WHEN = ".sub-when";
export const MAIN_SUBGROUPS = `main ${SUBGROUP}`;
export const GONE_BY = `.${GROUP_GONE_BY}`;
export const VERSION_SECTION = `#${GROUP_VERSIONS}`;
