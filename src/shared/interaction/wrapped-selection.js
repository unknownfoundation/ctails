  // Chrome fills the entire line box for a native selection. Paint the selected text's
  // own fragments where an approved wrapped link has visible space between lines.
  function bindWrappedSelection(document, window, container) {
    if (!container) return;
    let paintedLink;
    let fragments = [];
    function paintWrappedSelection() {
      paintedLink?.removeAttribute("data-painted-selection");
      for (const fragment of fragments) fragment.remove();
      fragments = [];
      paintedLink = null;
      const selection = document.getSelection();
      if (!selection || selection.isCollapsed) return;
      const selected = selection.getRangeAt(0);
      const enclosing = selected.commonAncestorContainer;
      const element = enclosing.nodeType === Node.ELEMENT_NODE ? enclosing : enclosing.parentElement;
      const label = element?.closest(".source-link > span");
      const link = label?.parentElement;
      if (!link || !container.contains(link)) return;
      const lines = document.createRange();
      lines.selectNodeContents(label);
      if (lines.getClientRects().length < 2) return;
      const origin = link.getBoundingClientRect();
      for (const box of selected.getClientRects()) {
        if (!box.width || !box.height) continue;
        const fragment = document.createElement("span");
        fragment.className = "selection-fragment";
        fragment.setAttribute("aria-hidden", "true");
        fragment.style.left = (box.left - origin.left) + "px";
        fragment.style.top = (box.top - origin.top) + "px";
        fragment.style.width = box.width + "px";
        fragment.style.height = box.height + "px";
        link.prepend(fragment);
        fragments.push(fragment);
      }
      link.setAttribute("data-painted-selection", "");
      paintedLink = link;
    }
    document.addEventListener("selectionchange", paintWrappedSelection);
    window.addEventListener("resize", paintWrappedSelection);
  }
