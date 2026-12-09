// Plant fragments in links on the paths the build uses.
import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const SOUP = 'src/apps/cloudsoup/dist/cloudsoup/index.html';
const SUNSET = 'src/apps/cloudsunset/dist/cloudsunset/index.html';
const ASSEMBLED = 'dist/index.html';

describe('fragments in links to AWS', () => {
  after(removeTrees);
  for (const [path, markup] of [
    [SOUP, '<a href="https://docs.aws.amazon.com/example.html#section">Guide</a>'],
    [SUNSET, "<a href='//AWS.amazon.com/example/?a=1&amp;b=2#'>Announcement</a>"],
    [ASSEMBLED, '<a HREF=https://repost.aws/example&#35;section>Article</a>'],
    [SOUP, '<a href="https://bucket.s3.amazonaws.com/example#section">File</a>'],
  ]) {
    it('refuses ' + markup, () => {
      const result = runCheck('link-fragments', makeTree({ [path]: markup }));
      assert.equal(result.code, 1);
      assert.ok(result.lines.some(line => line.includes(path + ':1:')));
      assert.match(result.last, /1 built pages read, 1 links read, 1 finding$/);
    });
  }
  const query = 'https://docs.aws.amazon.com/example.html?x=%23';
  const lawful = `<a href="${query}">Guide</a>\n`;

  it('N149 reports a literal fragment beside an encoded hash in the query of the same page', () => {
    const result = runCheck('all', makeTree({ [SOUP]: lawful + `<a href="${query}#section">Section</a>` }),
      ['--check=link-fragments']);
    assert.equal(result.code, 1);
    assert.deepEqual(result.lines.filter(line => line.includes('AWS link has a fragment')), [
      `link-fragments: ${SOUP}:2: AWS link has a fragment: ${query}#section`,
    ]);
    assert.ok(result.lines.includes('link-fragments: 1 built pages read, 2 links read, 1 finding'));
    assert.equal(result.last, 'all: 1 checks run, 1 failed');
  });

  it('N149 accepts the encoded hash in both query strings', () => {
    const clean = runCheck('all', makeTree({ [SOUP]: lawful + lawful }), ['--check=link-fragments']);
    assert.equal(clean.code, 0);
    assert.ok(clean.lines.includes('link-fragments: 1 built pages read, 2 links read, 0 findings'));
    assert.equal(clean.last, 'all: 1 checks run, 0 failed');
  });

  it('keeps local and other hosts’ anchors, query strings and encoded hash characters', () => {

    const markup = [
      '<a href="https://docs.aws.amazon.com/example.html?x=%23">Guide</a>',
      '<a href="../cloudsoup/index.html#storage">Card</a>',
      '<a href="https://aws.amazon.com.example.org/example#section">Another host</a>',
      '<!-- <a href="https://docs.aws.amazon.com/ignored#section">Guide</a> -->',
      '<script>const sample = \'<a href="https://docs.aws.amazon.com/ignored#section">Guide</a>\';</script>',
    ].join('\n');
    const result = runCheck('link-fragments', makeTree({ [SOUP]: markup }), ['cloudsoup']);
    assert.equal(result.code, 0);
    assert.match(result.last, /1 built pages read, 3 links read, 0 findings in cloudsoup$/);
  });
});
