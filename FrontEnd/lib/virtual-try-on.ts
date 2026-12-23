export type CameraFailure = 'insecure' | 'permission' | 'unavailable' | 'busy' | 'interrupted' | 'unsupported' | 'unknown';

export function cameraConstraints(): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      facingMode: { ideal: 'user' },
      width: { ideal: 1280, max: 1280 },
      height: { ideal: 720, max: 720 },
      frameRate: { ideal: 30, max: 30 },
    },
  };
}

export function cameraFailure(error: unknown): CameraFailure {
  if (!(error instanceof DOMException)) return 'unknown';
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'permission';
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return 'unavailable';
  if (error.name === 'NotSupportedError') return 'unsupported';
  if (error.name === 'NotReadableError') return 'busy';
  if (error.name === 'AbortError') return 'interrupted';
  if (error.name === 'InvalidStateError') return 'interrupted';
  return 'unknown';
}

export function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}
