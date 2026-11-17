let nextId = 0;
let stopHandle: { id: number; fn: () => void } | null = null;

/** Register the stop callback for the utterance that is currently speaking. */
export function registerPlaybackStop(fn: () => void): number {
  const id = ++nextId;
  stopHandle = { id, fn };
  return id;
}

/** Drop this utterance's stop hook without stopping a newer one. */
export function clearPlaybackStop(id: number) {
  if (stopHandle?.id === id) stopHandle = null;
}

/** Stop whatever utterance is playing. */
export function stopActivePlayback() {
  const current = stopHandle;
  stopHandle = null;
  current?.fn();
}
