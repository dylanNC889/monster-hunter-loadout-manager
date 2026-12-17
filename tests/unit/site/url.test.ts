import { describe, it, expect } from 'vitest';
import { appUrl } from '../../../lib/site/url';

// Feature 005 (FR-005): links the app builds by hand must keep the GitHub Pages base path.
describe('appUrl', () => {
  const pages = {
    origin: 'https://dylannc889.github.io',
    basePath: '/Monster-Hunter-Loadout-Manager',
    trailingSlash: true,
  };

  it('adds the Pages base path and the trailing slash the static site uses', () => {
    expect(appUrl('/build', '?b=abc', pages)).toBe(
      'https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/build/?b=abc',
    );
  });

  it('leaves a normal server build as it was (no base path, no trailing slash)', () => {
    expect(
      appUrl('/build', '?b=abc', {
        origin: 'http://localhost:3000',
        basePath: '',
        trailingSlash: false,
      }),
    ).toBe('http://localhost:3000/build?b=abc');
  });

  it('accepts a search string with or without its "?" and an empty one', () => {
    expect(appUrl('/build', 'b=abc', pages)).toBe(
      'https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/build/?b=abc',
    );
    expect(appUrl('/guess', '', pages)).toBe(
      'https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/guess/',
    );
  });

  it('does not double slashes from a base path or path that already has one', () => {
    expect(appUrl('/build/', '', { ...pages, basePath: '/Monster-Hunter-Loadout-Manager/' })).toBe(
      'https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/build/',
    );
    expect(appUrl('/', '', pages)).toBe(
      'https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/',
    );
  });

  it('refuses a path that is not site-relative', () => {
    expect(() => appUrl('build', '', pages)).toThrow();
    expect(() => appUrl('https://example.com/build', '', pages)).toThrow();
  });
});
