// confetti.js — Celebration particle burst engine using canvas-confetti
import confetti from 'canvas-confetti';

/**
 * Fires a celebratory burst from both bottom corners (cannon style)
 */
export function fireRoomLaunchConfetti() {
  const count = 200;
  const defaults = {
    origin: { y: 0.7 },
    disableForReducedMotion: true,
    zIndex: 9999,
  };

  function fire(particleRatio, opts) {
    confetti({
      ...defaults,
      ...opts,
      particleCount: Math.floor(count * particleRatio),
    });
  }

  fire(0.25, {
    spread: 26,
    startVelocity: 55,
  });
  fire(0.2, {
    spread: 60,
  });
  fire(0.35, {
    spread: 100,
    decay: 0.91,
    scalar: 0.8,
  });
  fire(0.1, {
    spread: 120,
    startVelocity: 25,
    decay: 0.92,
    scalar: 1.2,
  });
  fire(0.1, {
    spread: 120,
    startVelocity: 45,
  });
}

/**
 * Fires a mini emoji/color pop at a specific screen position
 */
export function fireReactionPop(xRatio = 0.5, yRatio = 0.8) {
  confetti({
    particleCount: 25,
    angle: 90,
    spread: 45,
    origin: { x: xRatio, y: yRatio },
    zIndex: 9999,
    colors: ['#ffc52e', '#43c18c', '#0b5d68', '#d33f45', '#f1f4f2'],
    disableForReducedMotion: true,
  });
}
