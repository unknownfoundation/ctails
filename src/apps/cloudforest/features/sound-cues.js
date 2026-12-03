  // ---------- sound: made by the family's sound (sound.js); this script says when, and Sound off silences all of it ----------
  // The one sound button is the bar's (aria-pressed "true" is on), one switch for the four products, which the sound
  // keeps under the family's key, so the game opens as the last page was left; the browser lets it speak after the
  // first tap.
  var SND = window.ForestSound || { play: function () {}, set: function () {}, isOn: function () { return true; }, wake: function () { return null; }, ready: function () { return false; }, running: function () { return false; } };
  var soundOn = SND.isOn();
  function audio() { return SND.wake(); }
  // `after` (ms) lets a sound be laid along a motion, as the deal's flicks are along its cards
  function play(name, after) { if (soundOn) SND.play(name, after); }
  var soundB = $('.fam-sound');
  if (soundB) soundB.addEventListener('click', function () {
    soundOn = !soundOn;
    SND.set(soundOn);
    if (soundOn) play('sheet');   // it speaks as it is turned on
  });
  $$('[data-sound]').forEach(function (b) { b.addEventListener('click', function () { play(b.dataset.sound); }); });

