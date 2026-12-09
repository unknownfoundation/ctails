  // These selectors identify the same page elements across the joined navigation and search scripts.
  var RESULTS = '#results';
  var ABOUT_OPEN = '.about-open';
  var INERT = '[inert]';
  var AREA_LINK = '.go-aa';
  var GROUP_SQUARE = '.ov-grp';
  var LINK = 'a[href]';
  var OVERVIEW_SERVICE_ROW = '.ov-svc';
  var REFERENCE_VIEW = '.overview, article.soup-svc';
  var MARKS = '.marks', ROW_BUTTON = '.row-btn';
  var PANEL = '.panel, .source-list li[data-kind="cost"]';
  var ROW_HEADS = '.row-btn, h2, h3, h4';
  var COMPARISON_FRAME = '.tframe';
  var OVERVIEW_SERVICE_LINK = 'a.ov-name';
  // the view's name: a card's page's h1, an area's plate's h2
  var VIEW_NAME = 'h1, h2';
  var d = document, root = d.documentElement;
  // A page the reader comes back to (Back, Forward, a reload) stands where the browser restores it; landing at the top
  // or at the target of the address is for a page opened anew, and would undo the restoring.
  var RETURNING_TYPES = ['back_forward', 'reload'];
  var navigation = performance.getEntriesByType('navigation')[0];
  var isReturning = !!navigation && RETURNING_TYPES.indexOf(navigation.type) !== -1;
  var $ = function (s, element) { return (element || d).querySelector(s); };
  var $$ = function (s, element) { return Array.prototype.slice.call((element || d).querySelectorAll(s)); };

  var css = function (name) { return getComputedStyle(root).getPropertyValue(name).trim(); };
  var px = function (name) {
    var tokenValue = css(name), numericValue = parseFloat(tokenValue);
    return /rem$/.test(tokenValue) ? numericValue * parseFloat(getComputedStyle(root).fontSize) : numericValue;
  };
  var familyBar = $('.fam');
  var main = $('#main'), side = $('#side'), bar = $('#bar'), topbar = $('#topbar'), foot = $('#foot');
  var servB = $('#services');
  var search = $('#search'), find = $('#find'), results = $(RESULTS), searchOpenB = $('#search-open'), closeB = $('#search-close');
  var drop = $('#drop'), found = $('#found'), searchStatus = $('#search-status'), empty = $('#empty'), emptyWord = $('#empty-word'), clearB = $('#find-clear'), noCards = $('#no-cards');
  // An area or a card supplies the current view.
  var view = $(REFERENCE_VIEW, main);
  var narrow = window.matchMedia(getComputedStyle(d.documentElement).getPropertyValue('--q-narrow').trim());

  var mastheadElement = $('#mast'), sideMastheadSlot = $('.side-column-top'), phoneMastheadSlot = $('.phone-head-masthead'), slot = $('.search-slot'), app = $('.app');
  var hasSelection = function () { var s = window.getSelection && window.getSelection(); return !!(s && s.toString()); };

  // the element of the view an anchor names: a thing inside the view; none for no anchor, the view itself or a thing
  // the view does not hold
  function resolveViewFragment(hash) {
    var id = readFragmentId(hash);
    var element = id ? d.getElementById(id) : null;
    return element && element !== view && view.contains(element) ? element : null;
  }
  // focus moved by the script: no ring ([data-quiet] in the stylesheet) until the element loses it
  function focusWithoutRing(element) {
    if (!element) return;
    if (!element.hasAttribute('tabindex') && !element.matches('a[href], button, summary, input')) element.setAttribute('tabindex', '-1');
    element.setAttribute('data-quiet', '');
    element.addEventListener('blur', function off() { element.removeAttribute('data-quiet'); element.removeEventListener('blur', off); });
    element.focus({ preventScroll: true });
  }
  function focusTargetHeading(target) {
    var section = target.classList.contains('section-alias') ? target.parentElement : target;
    focusWithoutRing($(ROW_HEADS, section) || section);
  }
