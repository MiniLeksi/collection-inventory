// C4: only pictures from the services' own hosts, over https, are ever used.
import { describe, expect, it } from 'vitest';
import { safePictureUrl } from './pictureAddress';

const HOSTS = ['covers.openlibrary.org', 'coverartarchive.org'];

describe('C4 safePictureUrl', () => {
  it('keeps an https address on an allowed host', () => {
    expect(safePictureUrl('https://covers.openlibrary.org/b/id/1-L.jpg', HOSTS)).toBe('https://covers.openlibrary.org/b/id/1-L.jpg');
  });

  it('switches an http address of an allowed host to https (the Cover Art Archive lists http)', () => {
    expect(safePictureUrl('http://coverartarchive.org/release/abc/1.jpg', HOSTS)).toBe('https://coverartarchive.org/release/abc/1.jpg');
  });

  it.each([
    ['another host', 'https://example.com/cover.jpg'],
    ['a look-alike host', 'https://covers.openlibrary.org.example.com/x.jpg'],
    ['the allowed name only in the path', 'https://example.com/covers.openlibrary.org/x.jpg'],
    ['another host hidden behind a name', 'https://covers.openlibrary.org@example.com/x.jpg'],
    ['a name and password in front of an allowed host', 'https://someone:word@covers.openlibrary.org/x.jpg'],
    ['a port on an allowed host', 'https://covers.openlibrary.org:8443/x.jpg'],
    ['a script address', 'javascript:alert(1)'],
    ['a data address', 'data:image/png;base64,AAAA'],
    ['plain text', 'not an address'],
    ['an empty text', ''],
    ['an address over 2,000 letters', `https://covers.openlibrary.org/${'a'.repeat(2_100)}`],
    ['an ftp address', 'ftp://covers.openlibrary.org/x.jpg'],
  ])('refuses %s', (_case, address) => {
    expect(safePictureUrl(address, HOSTS)).toBeNull();
  });

  it.each([null, undefined, 42, {}, ['https://covers.openlibrary.org/x.jpg']])('refuses something that is not text: %j', (value) => {
    expect(safePictureUrl(value, HOSTS)).toBeNull();
  });

  it('ignores upper case in the host, as browsers do', () => {
    expect(safePictureUrl('https://COVERS.OpenLibrary.org/b/id/1-L.jpg', HOSTS)).toBe('https://covers.openlibrary.org/b/id/1-L.jpg');
  });
});
