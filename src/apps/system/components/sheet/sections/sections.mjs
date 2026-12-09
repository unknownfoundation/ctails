// The sheet's sections: a part of the sheet under its heading (the table, the base), a part of the base under its own,
// and a part of a product's set.

const renderSection = (id, heading, lead, body) => `<section class="sh-part" id="${id}" aria-labelledby="${id}-h"><header><h2 id="${id}-h">${heading}</h2>${lead}</header>${body}</section>`;
const renderSubsection = (id, heading, lead, body) => `<section class="sh-sub" id="${id}" aria-labelledby="${id}-h"><h3 id="${id}-h">${heading}</h3><p>${lead}</p>${body}</section>`;
const renderSetPart = (id, heading, lead, body, className = '') => `<section class="set-part" id="${id}" aria-labelledby="${id}-h"><h3 id="${id}-h">${heading}</h3><p class="set-lead">${lead}</p><div class="solo${className}">${body}</div></section>`;

export { renderSection, renderSubsection, renderSetPart };
