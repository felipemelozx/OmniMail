let cachedDataUri: string | null = null;

/**
 * Synthesizes a clean two-tone email chime as a standard 16-bit PCM WAV data URI.
 * Zero external audio files required, 100% offline and universal across all browsers.
 */
export function getChimeWavDataUri(): string {
  if (cachedDataUri) return cachedDataUri;

  const sampleRate = 22050;
  const duration = 0.5;
  const numSamples = Math.floor(sampleRate * duration);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  function writeString(offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  // RIFF Chunk
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');

  // fmt subchunk
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, 1, true); // NumChannels (1 = Mono)
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * 2, true); // ByteRate (SampleRate * NumChannels * BitsPerSample/8)
  view.setUint16(32, 2, true); // BlockAlign (NumChannels * BitsPerSample/8)
  view.setUint16(34, 16, true); // BitsPerSample (16 bits)

  // data subchunk
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  // Synthesize pleasant two-tone bell chime (587.33 Hz D5 + 880 Hz A5)
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    // Bell 1: 587.33 Hz (warm base bell)
    sample += Math.sin(2 * Math.PI * 587.33 * t) * Math.exp(-t * 14) * 0.5;

    // Bell 2: 880 Hz (crisp higher harmonic)
    if (t > 0.08) {
      sample += Math.sin(2 * Math.PI * 880 * (t - 0.08)) * Math.exp(-(t - 0.08) * 9) * 0.6;
    }

    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + i * 2, Math.floor(clamped * 32767), true);
  }

  // Convert binary ArrayBuffer to base64
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  cachedDataUri = `data:audio/wav;base64,${btoa(binary)}`;
  return cachedDataUri;
}

/**
 * Universally plays the chime sound using all available browser mechanisms:
 * 1. HTML5 Audio (best compatibility with data URIs)
 * 2. Web Audio API with explicit ctx.resume() (bypasses suspended state)
 */
export async function playDirectChime(): Promise<boolean> {
  // Method 1: HTML5 Audio constructor
  try {
    if (typeof Audio !== 'undefined') {
      const audio = new Audio(getChimeWavDataUri());
      audio.volume = 0.8;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        await playPromise;
        return true;
      }
    }
  } catch (err) {
    console.debug('HTML5 Audio play error:', err);
  }

  // Method 2: Web Audio API with resume
  try {
    if (typeof window !== 'undefined') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        const ctx = new AudioContextClass();
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, now);
        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.3);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880, now + 0.08);
        gain2.gain.setValueAtTime(0.35, now + 0.08);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.08);
        osc2.stop(now + 0.5);
        return true;
      }
    }
  } catch (err) {
    console.debug('Web Audio API play error:', err);
  }

  return false;
}
