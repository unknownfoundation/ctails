// A publish can reuse a revision only after the package version changes.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { versionRaised } from '../../../scripts/release/version-raised.mjs';

describe('The release version', () => {
  it('accepts a changed version', () => {
    assert.equal(versionRaised('1.0.0', '{"version":"0.9.0"}'), true);
  });
  it('refuses the same version', () => {
    assert.equal(versionRaised('1.0.0', '{"version":"1.0.0"}'), false);
  });
  it('accepts the first release after a revision without package.json', () => {
    assert.equal(versionRaised('1.0.0', null), true);
  });
  it('refuses an unreadable previous manifest', () => {
    assert.throws(() => versionRaised('1.0.0', '{'), SyntaxError);
  });
});
