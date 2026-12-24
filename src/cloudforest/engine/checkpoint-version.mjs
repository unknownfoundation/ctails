// Checkpoint schema versions are independent of storage-key spelling.
export const CHECKPOINT_VERSION = 20;

export const isSamePosition = (first, second) => {
	if (first === null || second === null) return first === second;
	return (
		first.tableId === second.tableId &&
		first.game === second.game &&
		first.revision === second.revision
	);
};
