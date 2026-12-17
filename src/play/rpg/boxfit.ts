/**
 * The adventure's host box (`.rh` in `.mode-host`): `use:boxFit` writes the box's height on `.rh` as `--box-h`, which
 * the wide layout's pad and map go by (never by what is beside them, so a row that comes or goes beside them never
 * grows or shrinks the map between the two clicks of a double-click). docs/SEVEN-CHANGES-SPEC.md 2.5b.
 */

/** `use:boxFit` on `.rh`: keeps `--box-h` the box's height as the box, the window or what's in it changes. */
export function boxFit(rh: HTMLElement): { destroy(): void } {
  const box = rh.closest<HTMLElement>('.mode-host');
  if (!box) return { destroy() {} };
  let frame = 0;
  let key = '';
  const run = (): void => {
    frame = 0;
    const h = box.clientHeight;
    const k = `${h}`;
    if (k === key) return;
    key = k;
    rh.style.setProperty('--box-h', `${h}px`);
  };
  const soon = (): void => {
    if (!frame) frame = requestAnimationFrame(run);
  };
  const ro = new ResizeObserver(soon);
  ro.observe(box);
  ro.observe(rh);
  run();
  return {
    destroy() {
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    },
  };
}
