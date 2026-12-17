import {
	readSourceRecordModule,
	SourceRecordShapeError,
} from "../../../src/shared/build/source-record.mjs";

// A source scan also reads executable modules with a default export.
export const findSourceRecordModule = (source) => {
	try {
		return readSourceRecordModule(source);
	} catch (error) {
		if (!(error instanceof SourceRecordShapeError)) throw error;
	}
};
