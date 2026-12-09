  // A hidden thing: a press on the home masthead's bowl and three short names rise out of the soup and sink back. The
  // letters are made at the press and removed when the last has sunk (nothing of them stands in the page at rest); a
  // press while they are up does nothing; the logo stays a picture, not a control.
  // The same plays once when the page opens on the overview, as every site's logo does at --logo-start, as well as at
  // a press.
  var home = $('.mh-home'), bowl = home && $('.mh-logo', home);
  function raiseBowlLetters() {
    if (!bowl.offsetWidth || $('.soup-bits', home)) return;
    var box = document.createElement('span');
    box.className = 'soup-bits'; box.setAttribute('aria-hidden', 'true');
    box.style.left = bowl.offsetLeft + 'px'; box.style.top = bowl.offsetTop + 'px';
    box.style.width = bowl.offsetWidth + 'px'; box.style.height = bowl.offsetHeight + 'px';
    home.dataset.soup.split(' ').forEach(function (name) {
      var letter = document.createElement('b');
      letter.textContent = name;
      box.appendChild(letter);
    });
    home.appendChild(box);
    box.lastChild.addEventListener('animationend', function () { box.remove(); });
  }
  if (bowl && home.dataset.soup) {
    bowl.addEventListener('click', raiseBowlLetters);
    var logoStart = css('--logo-start');
    var MS_PER_SECOND = 1000;
    window.setTimeout(raiseBowlLetters, parseFloat(logoStart) * (logoStart.endsWith('ms') ? 1 : MS_PER_SECOND));
  }
