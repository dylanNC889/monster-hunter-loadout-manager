import { describe, it, expect } from 'vitest';
import { encodeBuild, decodeBuild } from '../../lib/share/encode';
import { knownGoodSelection } from '../fixtures/mh-world';

describe('build link encode/decode', () => {
  it('round-trips title + selection through a URL-safe token', () => {
    const token = encodeBuild('mh-world', knownGoodSelection);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/); // url-safe, no +/=
    expect(decodeBuild(token)).toEqual({ titleId: 'mh-world', selection: knownGoodSelection });
  });

  it('returns null for a malformed token', () => {
    expect(decodeBuild('%%%not-base64%%%')).toBeNull();
  });

  it('returns null when the payload is missing a title or selection', () => {
    expect(decodeBuild(encodeBuild('mh-world', { hello: 'world' } as never))).toBeNull();
  });
});
