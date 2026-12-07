import { describe, expect, it } from 'vitest';
import { SfxPlayer } from '../../src/audio/sfx';

describe('SfxPlayer', () => {
  it('clamps volume to [0, 1] and ignores non-finite input', () => {
    const player = new SfxPlayer();

    player.setVolume(2);
    expect(player.getVolume()).toBe(1);

    player.setVolume(-0.5);
    expect(player.getVolume()).toBe(0);

    player.setVolume(0.35);
    expect(player.getVolume()).toBe(0.35);

    player.setVolume(Number.NaN);
    expect(player.getVolume()).toBe(0.35);
  });

  it('toggles mute cleanly', () => {
    const player = new SfxPlayer();

    expect(player.isMuted()).toBe(false);
    player.setMuted(true);
    expect(player.isMuted()).toBe(true);
    player.setMuted(false);
    expect(player.isMuted()).toBe(false);
  });

  it('never throws without an AudioContext or while muted', () => {
    const player = new SfxPlayer();

    expect(() => {
      player.playSolderClick();
      player.playPurchase();
      player.playOrderClaim();
      player.playStageUnlock();
      player.playPrestige();
    }).not.toThrow();

    player.setMuted(true);
    expect(() => player.playSolderClick()).not.toThrow();

    player.setMuted(false);
    player.setVolume(0);
    expect(() => player.playPurchase()).not.toThrow();
  });
});
