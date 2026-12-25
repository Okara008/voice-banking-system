import { supabase } from "@/components/lib/supabase";
import * as Speech from "expo-speech";

// 0-100, the same scale as the two sliders on the profile page
export const DEFAULT_SPEED = 50;
export const DEFAULT_VOLUME = 70;

// speed 0 -> half speed, 50 -> normal, 100 -> one and a half times as fast
export const rateFromSpeed = (speed: number) => 0.5 + speed / 100;

// volume 0 is silent, 100 is full volume
export const volumeFromLevel = (volume: number) => volume / 100;

// Reads the signed-in user's saved speed and volume from the users table.
// Falls back to the defaults when nobody is signed in (for example on the
// login page) or if anything goes wrong, so speaking never fails because of it.
export async function loadVoiceSettings() {
	const defaults = { speed: DEFAULT_SPEED, volume: DEFAULT_VOLUME };
	try {
		const { data: auth } = await supabase.auth.getUser();
		if (!auth?.user) return defaults;

		const { data, error } = await supabase
			.from("users")
			.select("voice_speed, voice_volume")
			.eq("user_id", auth.user.id)
			.maybeSingle();
		if (error || !data) return defaults;

		return {
			speed: data.voice_speed ?? DEFAULT_SPEED,
			volume: data.voice_volume ?? DEFAULT_VOLUME,
		};
	} catch {
		return defaults;
	}
}

// Spoken and shown when the voice assistant could not make out what was said
export const NOT_UNDERSTOOD = "Sorry, couldn't understand what you said, please retry.";

let speakToken = 0;

// Speaks at the user's saved speed and volume. A newer call cancels an older one.
export async function speakWithSettings(text: string) {
	const token = ++speakToken;
	void Speech.stop();
	const { speed, volume } = await loadVoiceSettings();
	if (token !== speakToken) return; // something newer started meanwhile
	Speech.speak(text, {
		language: "en-GB",
		rate: rateFromSpeed(speed),
		volume: volumeFromLevel(volume),
	});
}

export function stopSpeaking() {
	speakToken++;
	void Speech.stop();
}
