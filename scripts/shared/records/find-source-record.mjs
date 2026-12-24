// A source scan also reads executable modules with a default export.
import {
	readSourceRecordModule,
	SourceRecordShapeError,
} from "../../../src/shared/build/source-record.mjs";

export const findSourceRecordModule = (source) => {
	try {
		return readSourceRecordModule(source);
	} catch (error) {
		if (!(error instanceof SourceRecordShapeError)) throw error;
	}
};
