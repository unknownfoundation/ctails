// A repeated press replaces the same tile's pending end; its DOM node holds no timer.
export function createSoundTiming(measurement) {
  const MS_PER_SECOND = 1000;
  const durations = new Map();
  const timers = new Map();
  return {
    remember(key, durationSeconds) { durations.set(key, durationSeconds); },
    light(key, show, hide) {
      show();
      window.clearTimeout(timers.get(key));
      timers.set(key, window.setTimeout(hide, ((durations.get(key) || measurement.unmeasured) + measurement.tap) * MS_PER_SECOND));
    },
  };
}
