import { describe, it, expect } from 'vitest';
import { encodeBuild, decodeBuild } from '../../lib/share/encode';
import { knownGoodSelection } from '../fixtures/mh-world';

describe('build link encode/decode', () => {
  it('round-trips a selection through a URL-safe token', () => {
    const token = encodeBuild(knownGoodSelection);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/); // url-safe, no +/=
    expect(decodeBuild(token)).toEqual(knownGoodSelection);
  });

  it('returns null for a malformed token', () => {
    expect(decodeBuild('%%%not-base64%%%')).toBeNull();
  });

  it('returns null when the payload is not a Selection', () => {
    const bogus = encodeBuild({ hello: 'world' } as never);
    expect(decodeBuild(bogus)).toBeNull();
  });
});
