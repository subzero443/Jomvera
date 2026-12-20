"use client";

let sharedAudioCtx: AudioContext | null = null;
const SOUND_MUTE_KEY = "jomvera_notification_sound_muted";

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

export function isNotificationSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setNotificationSoundMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_MUTE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage restrictions
  }
}

/**
 * Unlocks Web Audio on the first user gesture so later realtime notifications
 * can chime reliably on iPhone Safari, Android Chrome, and Desktop browsers.
 */
export function unlockJomveraNotificationSound(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore audio errors
  }
}

/**
 * Plays a crisp, iPhone-inspired tri-tone bell chime (no external MP3 required).
 */
export function playJomveraNotificationSound(force = false): void {
  if (!force && isNotificationSoundMuted()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime + 0.01;
    // Crisp iOS-like rising bell notes: E5 -> G#5 -> B5 -> E6 (soft harmonic tail)
    const notes: Array<{ freq: number; start: number; dur: number; gain: number }> = [
      { freq: 659.25, start: 0, dur: 0.19, gain: 0.12 },
      { freq: 830.61, start: 0.085, dur: 0.22, gain: 0.14 },
      { freq: 987.77, start: 0.17, dur: 0.36, gain: 0.16 },
    ];

    for (const note of notes) {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      harmonic.type = "triangle";
      harmonic.frequency.setValueAtTime(note.freq * 2, now + note.start);

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.setValueAtTime(0.18, now + note.start);

      gainNode.gain.setValueAtTime(0.0001, now + note.start);
      gainNode.gain.exponentialRampToValueAtTime(
        note.gain,
        now + note.start + 0.014
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.dur
      );

      osc.connect(gainNode);
      harmonic.connect(harmonicGain);
      harmonicGain.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc.start(now + note.start);
      harmonic.start(now + note.start);
      osc.stop(now + note.start + note.dur + 0.04);
      harmonic.stop(now + note.start + note.dur + 0.04);
    }
  } catch {
    // Ignore autoplay/device audio blocks quietly
  }
}
