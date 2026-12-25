// DEMO ONLY: the key ships inside the app, so anyone can extract it.
// Set it in .env as EXPO_PUBLIC_GEMINI_API_KEY. Move the call behind a server before release.
const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY ?? "";
const GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Sends one generateContent request to Gemini and returns the JSON response.
export async function callGemini(body: object): Promise<any> {
	if (!GEMINI_API_KEY) {
		throw new Error("EXPO_PUBLIC_GEMINI_API_KEY is not set");
	}
	// fetch in React Native has no timeout, so stop waiting after 45 seconds
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 45000);
	try {
		const res = await fetch(GEMINI_URL, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"x-goog-api-key": GEMINI_API_KEY,
			},
			body: JSON.stringify(body),
			signal: controller.signal,
		});
		const json = await res.json();
		if (!res.ok) {
			throw new Error(json?.error?.message ?? `Gemini error ${res.status}`);
		}
		return json;
	} finally {
		clearTimeout(timer);
	}
}
