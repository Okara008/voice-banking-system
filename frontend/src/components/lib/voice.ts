import * as Speech from 'expo-speech';

// Voices depend on the phone. If your phone has 'en-NG', try that.
const VOICE_LANGUAGE = 'en-GB';

export function speak(text: string, opts: { rate?: number; volume?: number } = {}) {
  Speech.stop(); // cut off anything still being read
  Speech.speak(text, {
    language: VOICE_LANGUAGE,
    rate: opts.rate ?? 1.0,
    volume: opts.volume ?? 1.0,
  });
}

export const stopSpeaking = () => Speech.stop();