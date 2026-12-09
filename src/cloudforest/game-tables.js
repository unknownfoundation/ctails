  // Keep game-data parsing after keyboard, loader, word and focus initialization; merging into the page entry would move it ahead of them.
  // What Forest reads from its built game data and table elements.
  var DATA = JSON.parse(d.getElementById('game-data').textContent);
  var seats = [];
  var LOOK = { '60': '1', '30': '2', '10': '3' };
  var ANIMALS = DATA.animals;

  function settled(fn) {
    if (d.readyState === 'complete') fn();
    else window.addEventListener('load',fn,{once:true});
  }
