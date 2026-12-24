// Selects a product's held records from its data as it stands, with the records of chosen files changed first, and keeps the report of what was left out.

/**
 * @param {(name: string) => any} readData reads one record of the product's data by its name
 * @param {(read: (name: string) => any, options: {report: {leftOut: any[]}}) => any} selectHeld the product's selection of held records
 * @returns {(changes?: Record<string, (record: any) => any>) => {held: any, report: {leftOut: any[]}}}
 */
export const buildHeldProbe =
	(readData, selectHeld) =>
	(changes = {}) => {
		const report = { leftOut: [] };
		const held = selectHeld(
			(name) => {
				const record = readData(name);
				return Object.hasOwn(changes, name) ? changes[name](record) : record;
			},
			{ report },
		);
		return { held, report };
	};
