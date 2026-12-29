import { describe, it, expect } from 'vitest';
import { generateRoomId, buildRoomLink, parseInvite } from '../roomId';

describe('generateRoomId', () => {
  it('generates a 10-character ID', () => {
    const id = generateRoomId();
    expect(id).toHaveLength(10);
  });

  it('generates only alphanumeric characters', () => {
    const id = generateRoomId();
    expect(id).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it('generates unique IDs', () => {
    const ids = new Set();
    for (let i = 0; i < 100; i++) {
      ids.add(generateRoomId());
    }
    expect(ids.size).toBe(100);
  });
});

describe('buildRoomLink', () => {
  it('builds a link with room ID', () => {
    const link = buildRoomLink('test123', null);
    expect(link).toContain('/room/test123');
    expect(link).not.toContain('#');
  });

  it('builds a link with room ID and key', () => {
    const link = buildRoomLink('test123', 'mykey');
    expect(link).toContain('/room/test123#mykey');
  });
});

describe('parseInvite', () => {
  it('accepts full links, links without https, paths and bare codes', () => {
    expect(parseInvite(' https://example.com/room/abc123#key ')).toBe('/room/abc123#key');
    expect(parseInvite('example.com/meet/abc123')).toBe('/meet/abc123');
    expect(parseInvite('/room/abc123')).toBe('/room/abc123');
    expect(parseInvite('abc123#key')).toBe('/room/abc123#key');
    expect(parseInvite('abc123', 'meet')).toBe('/meet/abc123');
  });
  it('rejects anything that is not a room', () => {
    for (const bad of ['', 'https://evil.example/login', 'javascript:alert(1)', '//evil.example/room/../x', 'two words']) {
      expect(parseInvite(bad)).toBeNull();
    }
  });
});
