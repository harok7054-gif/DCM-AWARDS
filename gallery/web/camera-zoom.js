// The range and the wheel both control magnification relative to the original 59° lens.
export function bindCameraZoom(canvas, slider, readout, enabled, changed) {
  const min = Number(slider.min), max = Number(slider.max), step = Number(slider.step);
  let wheelValue = Number(slider.value), current = wheelValue;

  function set(value, wheel) {
    wheelValue = Math.max(min, Math.min(max, value));
    const next = Number((min + Math.round((wheelValue - min) / step) * step).toFixed(2));
    if (next === current) return;
    current = next;
    slider.value = String(next);
    slider.setAttribute('aria-valuetext', next + '배');
    readout.textContent = next + '×';
    changed(next, wheel);
  }

  slider.addEventListener('input', () => set(Number(slider.value), false));
  canvas.addEventListener('wheel', event => {
    if (!enabled() || event.ctrlKey || event.metaKey || !event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1;
    const pixels = Math.max(-240, Math.min(240, event.deltaY * unit));
    set(wheelValue - pixels * 0.002, true);
  }, {passive: false});
}
