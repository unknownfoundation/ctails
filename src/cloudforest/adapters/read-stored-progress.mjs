// Read the stored envelope at the adapter boundary.
import { resolveStoredProgressRecord } from "../../shared/adapters/resolve-stored-progress-record.mjs";

export const readStoredProgress = ({ store, key, ...format }) => {
	return resolveStoredProgressRecord(store.getItem(key), format);
};
