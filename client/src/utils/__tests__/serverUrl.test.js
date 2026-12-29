import { describe, it, expect } from 'vitest';
import { resolveServerUrl } from '../serverUrl';

const page = (href) => new URL(href);

describe('resolveServerUrl', () => {
  it('uses the local server when developing on the same computer', () => {
    expect(resolveServerUrl('', true, page('http://localhost:5173/'))).toBe('http://localhost:4000');
  });
  it('never sends a phone on the LAN to its own localhost', () => {
    expect(resolveServerUrl('http://localhost:4000', true, page('https://192.168.1.5:5173/'))).toBe('https://192.168.1.5:5173');
    expect(resolveServerUrl('', true, page('http://192.168.1.5:5173/'))).toBe('http://192.168.1.5:5173');
  });
  it('keeps a configured public server, and falls back to the page origin in production', () => {
    expect(resolveServerUrl('https://api.example.com', false, page('https://example.com/'))).toBe('https://api.example.com');
    expect(resolveServerUrl('', false, page('https://example.com/'))).toBe('https://example.com');
  });
});
