import { callGemini } from "@/components/lib/gemini";
import { RECORDING_MIME } from "@/components/lib/holdToRecord";

export type VoiceLogin = { username: string | null; pin: string | null };

// Sends a recording to Gemini with a prompt and reads back the JSON it returns
async function readJsonFromAudio(base64: string, prompt: string): Promise<any | null> {
	const res = await callGemini({
		systemInstruction: { parts: [{ text: prompt }] },
		contents: [
			{
				role: "user",
				parts: [
					{ inlineData: { mimeType: RECORDING_MIME, data: base64 } },
					{ text: "Get the values from this audio." },
				],
			},
		],
		generationConfig: { responseMimeType: "application/json" },
	});
	const text: string =
		res?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "";
	try {
		return JSON.parse(text.replace(/```json|```/g, "").trim());
	} catch {
		return null;
	}
}

const DIGITS_NOTE =
	"Digits may be spoken as words: 'one two three' means 123. Reply with JSON only, no other text.";

// Reads the username and PIN from a recording (login screen)
export async function extractLoginFromAudio(base64: string): Promise<VoiceLogin | null> {
	const parsed = await readJsonFromAudio(
		base64,
		[
			"The user says their username and/or their 6-digit PIN for a bank app. They may say only one of them, or both.",
			DIGITS_NOTE,
			'Reply: {"username": string or null, "pin": 6 digits as a string, or null}. Use null for anything the user did not say.',
			"The username is one word with no spaces, in the form the user says it.",
		].join("\n"),
	);
	if (!parsed) return null;
	return {
		username: typeof parsed.username === "string" ? parsed.username.trim() : null,
		pin: typeof parsed.pin === "string" ? parsed.pin.replace(/\D/g, "") : null,
	};
}

// Reads only the 6-digit PIN from a recording (confirm transfer screen)
export async function extractPinFromAudio(base64: string): Promise<string | null> {
	const parsed = await readJsonFromAudio(
		base64,
		[
			"The user says their 6-digit transaction PIN for a bank app.",
			DIGITS_NOTE,
			'Reply: {"pin": 6 digits as a string, or null}.',
		].join("\n"),
	);
	return typeof parsed?.pin === "string" ? parsed.pin.replace(/\D/g, "") : null;
}
