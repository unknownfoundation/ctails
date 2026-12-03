// Apply production control states in a still specimen regardless of its host’s input device.
const forcedStates = { 'focus-visible': 'focus', 'focus-within': 'focus', hover: 'hover', active: 'pressed', focus: 'focus' };
// These conditions describe the pointer represented in the specimen, regardless of the viewer’s input.
export const specimenStyles = css => css
  .replace(/@media \(hover: hover\)(?: and \(pointer: fine\))?/g, '@media all')
  .replace(/@media \(hover: none\), ?\(pointer: coarse\)/g, '@media not all')
  .replace(/([^{}]+)\{/g, (whole, selector) => {
    if (selector.trimStart().startsWith('@')) return whole;
    return selector.replace(/:(focus-visible|focus-within|hover|active|focus)(?![\w-])/g, (pseudo, state) =>
      `:is(${pseudo},[data-specimen-state="${forcedStates[state]}"])`) + '{';
  });

