// Remote camera budget. Muted cameras stay published in LiveKit, so counting them would hide active ones.
export function selectCameras<T extends { isMuted: boolean }>(cameras: Iterable<T>, audioPriority: boolean, limit = 2): Set<T> {
  return new Set(audioPriority ? [] : [...cameras].filter(camera => !camera.isMuted).slice(0, limit));
}
