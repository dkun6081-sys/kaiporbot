// Loaded with --import in isolated fixtures when OMB_TEST_STALL_CLOCK=1: once the fixture writes
// <data dir>/stall-turns, every then-silent turn with no tool running has spent the stall window, and the
// watchdog sweeps every 50 ms. OMB_TEST_STALL_RELEASE_MS shortens the 6 s a stopped turn then keeps its conversation for.
// No authorization or dispatch decision changes.
import { registerHooks } from 'node:module';
const dataDir = process.env.OMB_DATA_DIR;
if (!dataDir || dataDir !== process.env.HOME || process.env.OMB_TEST_STALL_CLOCK !== '1') {
  throw new Error('The stall clock requires an explicitly isolated fixture');
}
const server = new URL('../index.ts', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (url !== server) return result;
    const source = String(result.source);
    // The watchdog is the server's only interval with this period; it and a room turn's time limit release a stopped turn.
    const anchor = 'checkMs: 60_000,', release = 'setTimeout(releaseOwnership, 6_000)';
    if (source.split(anchor).length !== 2 || source.split(release).length !== 3) throw new Error('Stall watchdog clock seam changed');
    const injected = "import { existsSync as stallMarkerExists } from 'node:fs';\n" +
      "const stallMarker = join(process.env.OMB_DATA_DIR, 'stall-turns');\n" +
      "const requestedReleaseMs = Number(process.env.OMB_TEST_STALL_RELEASE_MS);\n" +
      "const releaseMs = Number.isSafeInteger(requestedReleaseMs) && requestedReleaseMs > 0 && requestedReleaseMs <= 60_000 ? requestedReleaseMs : 6_000;\n";
    return { ...result, source: injected + source.replace(anchor,
      'checkMs: 50, now: () => Date.now() + (stallMarkerExists(stallMarker) ? TURN_STALL_MS : 0),')
      .replaceAll(release, 'setTimeout(releaseOwnership, releaseMs)') };
  },
});
