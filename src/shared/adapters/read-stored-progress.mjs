// Read the stored envelope at the adapter boundary.
import { resolveStoredProgressRecord } from "./resolve-stored-progress-record.mjs";

export const readStoredProgress = ({ store, key, ...format }) => {
	return resolveStoredProgressRecord(store.getItem(key), format);
};
