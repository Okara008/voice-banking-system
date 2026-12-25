import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

// Where this phone keeps the username + PIN used for fingerprint login.
// It is only saved after the user turns fingerprint on and logs in with their PIN.
const LOGIN_KEY = "voicebank-fingerprint-login";

type SavedLogin = { username: string; pin: string };

// True if the phone has a fingerprint sensor AND at least one fingerprint is set up
export async function canUseFingerprint() {
	const hasHardware = await LocalAuthentication.hasHardwareAsync();
	if (!hasHardware) return false;
	return LocalAuthentication.isEnrolledAsync();
}

// Shows the phone's fingerprint prompt. true = recognised, false = cancelled or not recognised.
export async function askFingerprint(promptMessage: string) {
	const result = await LocalAuthentication.authenticateAsync({
		promptMessage,
		cancelLabel: "Cancel",
	});
	return result.success;
}

export async function saveFingerprintLogin(username: string, pin: string) {
	await SecureStore.setItemAsync(
		LOGIN_KEY,
		JSON.stringify({ username, pin }),
	);
}

export async function readFingerprintLogin(): Promise<SavedLogin | null> {
	try {
		const raw = await SecureStore.getItemAsync(LOGIN_KEY);
		if (!raw) return null;
		const saved = JSON.parse(raw);
		if (
			typeof saved?.username === "string" &&
			typeof saved?.pin === "string"
		) {
			return { username: saved.username, pin: saved.pin };
		}
		return null;
	} catch {
		return null;
	}
}

export async function hasFingerprintLogin() {
	return (await readFingerprintLogin()) !== null;
}

export async function clearFingerprintLogin() {
	try {
		await SecureStore.deleteItemAsync(LOGIN_KEY);
	} catch {
		// nothing saved, nothing to clear
	}
}
