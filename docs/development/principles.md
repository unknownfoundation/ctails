# Principles

The code and documents follow this standard.

- Give each fact, rule, setting, identifier and selector one owned home at the narrowest level its consumers need.
- Folders mark domain boundaries; a wider home needs an actual shared consumer or declared contract.
- Use the owning tool first, a scanner only for gaps in tool coverage, and review for meaning and intent; a valid import can still carry a misplaced rule. [Tools](tools.md)
- Replace a path or rule; never keep two copies. Preserve behavior while changing structure or style.
- Precedence: project laws and behavior → domain boundaries → placement → names → form.
- Rules apply to test code and are required unless marked should. Give each rule a kebab-case word as its code, never a number; a generic rule held wholly by a tool is not restated in the documents and uses its configured rule name as its code. Codes identify rules in reviews, findings and baselines. A published code is never reused or renamed; retire it when its rule is removed.

## Related standards

Choose the concern of the work.

- [Structure](structure.md)
- [Documents](documents.md)
- [Names](names.md)
- [Code](code.md)
- [Styles](styles.md)
- [Tools](tools.md)
- [Tests](tests.md)
- [Glossary](glossary.md)
- [Build](build.md)
- [Commands](commands.md)
- [Changes](changes.md)
- [Page Composition](../family/composition.md)
