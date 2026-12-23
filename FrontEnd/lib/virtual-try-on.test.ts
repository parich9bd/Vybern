import { describe, expect, it, vi } from 'vitest';
import { cameraFailure, stopStream } from './virtual-try-on';

describe('camera recovery', () => {
  it.each([
    ['NotAllowedError', 'permission'],
    ['NotFoundError', 'unavailable'],
    ['NotSupportedError', 'unsupported'],
    ['NotReadableError', 'busy'],
    ['AbortError', 'interrupted'],
    ['InvalidStateError', 'interrupted'],
  ] as const)('classifies %s as %s', (name, expected) => {
    expect(cameraFailure(new DOMException('camera failure', name))).toBe(expected);
  });

  it('stops every acquired camera track during teardown', () => {
    const first = { stop: vi.fn() };
    const second = { stop: vi.fn() };
    stopStream({ getTracks: () => [first, second] } as unknown as MediaStream);
    expect(first.stop).toHaveBeenCalledOnce();
    expect(second.stop).toHaveBeenCalledOnce();
  });
});
