// Built pages carry the required notices and links, including the credit wherever an AWS icon appears.
// The notices check: every built page carries the notices the data contract asks of every page of every product, with the
// links it names, and a page that shows an AWS icon credits AWS's Architecture Icons and links their page. The addresses
// come from Soup’s index and Sunset’s about record. The check reads the built pages of each held site.
//
// Marks (the page carries them; this check never writes a notice): an element `data-notice="<kind>"` for each of
//   unofficial     the site is unofficial and not affiliated with AWS
//   marks          AWS's names and marks are AWS's, with a link to `site.aws.trademark_guidelines`
//   text-licence   the text and AWS's quotes are under CC BY-SA 4.0, with a link to `site.aws.documentation_licence`
//   code-licence   the code is under MIT
//   icons          the icons are AWS's Architecture Icons, with a link to `site.aws.architecture_icons`; required on
//                  a page that shows an icon, and no other
// Each notice equals the words its product uses, except the icon credit which begins with those words and can add
// generated credits. Linked notices hold an `<a href>` equal to the record’s address. An AWS icon is
// an element with `data-aws-icon` or an `img` whose `src` has the path part `icons/aws/` (the folder of the family's AWS
// icons). A notice in the head, a template, a fallback or a `hidden` subtree is no notice.
//
// Blind to: the meaning of the site's locale words, an icon drawn inline with no `data-aws-icon`
// and no such path, and a page a script writes (Cloud Balloon's and Cloud Forest's screens that a press opens). The law is
// about what the build wrote, so it is held here and no browser test holds it.
//
// notices/sites.json sets the product scope. An empty list runs the planted cases alone.
//
//   node scripts/check/notices.mjs [<site>] [--dry] [--root=<folder>]
import { runBuilt } from './built.mjs';
import { judge } from './notices/judge.mjs';
import { PLANTS } from './notices/plants.mjs';

runBuilt({
  check: 'notices',
  plants: PLANTS,
  judge,
  units: [['notices', 'the pages of a held site hold no element marked data-notice']],
});
