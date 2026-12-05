  // A window locks the page's scrolling (sheet/shapes.css), which hands a classic scrollbar's room back to the page
  // and widens everything behind the window. Each time a window opens or closes the page marks whether it scrolls, so
  // only a page with a scrollbar keeps that room under a window, and a page that fits shows no empty strip.
  const scrollbarPage = document.documentElement;
  function markScrollbarPage() {
    scrollbarPage.toggleAttribute('data-page-scrolls', scrollbarPage.scrollHeight > scrollbarPage.clientHeight);
  }
  new MutationObserver(markScrollbarPage).observe(document.body, {
    attributes: true, attributeFilter: ['data-window-open', 'open'], subtree: true,
  });
  markScrollbarPage();
