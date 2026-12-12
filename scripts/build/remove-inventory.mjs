// The checked build's private inventory is for local tooling, not the published site.
import { unlinkSync } from 'node:fs';

unlinkSync('dist/.ctales-build.json');
