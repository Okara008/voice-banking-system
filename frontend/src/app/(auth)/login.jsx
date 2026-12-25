import { useEffect, useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Field } from "../../components/field";
import { HelpSheet } from "../../components/HelpSheet";
import { PinBoxes } from "../../components/PinBoxes";
import { LoginSkeleton } from "../../components/skeletons";
import { Btn, Chip, Logo, Screen, usePalette } from "../../components/ui";
import { supabase } from "@/components/lib/supabase";
import {
	askFingerprint,
	canUseFingerprint,
	clearFingerprintLogin,
	hasFingerprintLogin,
	readFingerprintLogin,
	saveFingerprintLogin,
} from "@/components/lib/biometric";
import { useHoldToRecord } from "@/components/lib/holdToRecord";
import { extractLoginFromAudio } from "@/components/lib/voiceLogin";
import {
	NOT_UNDERSTOOD,
	speakWithSettings,
} from "@/components/lib/voiceSettings";

const HELP_STEPS = [
	"Enter your username.",
	"Enter your 6-digit PIN.",
	"Tap Login.",
	"If you turned on fingerprint in your profile settings, you can tap the fingerprint button instead.",
];
const LANGS = ["English", "Pidgin", "Igbo", "Yoruba", "Hausa", "French"];

// Finds the email registered to the username, then logs in with it and the PIN.
// Throws "Invalid username or PIN." if either step fails.
async function signIn(usernameValue, pinValue) {
	const { data: email, error: lookupError } = await supabase.rpc(
		"get_login_email_by_username",
		{ p_username: usernameValue.trim() },
	);
	if (lookupError || !email) throw new Error("Invalid username or PIN.");

	const { error } = await supabase.auth.signInWithPassword({
		email,
		password: pinValue,
	});
	if (error) throw new Error("Invalid username or PIN.");
}

// After a PIN login: if the user has fingerprint turned on (profile page),
// keep the login on this phone so the fingerprint button works next time.
// If it is off, remove anything kept. Never blocks or breaks the login.
async function rememberForFingerprint(usernameValue, pinValue) {
	try {
		const { data: auth } = await supabase.auth.getUser();
		if (!auth?.user) return;
		const { data } = await supabase
			.from("users")
			.select("fingerprint_enabled")
			.eq("user_id", auth.user.id)
			.maybeSingle();
		if (!data) return;

		if (data.fingerprint_enabled && (await canUseFingerprint())) {
			await saveFingerprintLogin(usernameValue.trim(), pinValue);
		} else {
			await clearFingerprintLogin();
		}
	} catch {
		// the login already worked; fingerprint can be set up next time
	}
}

export default function Login() {
	const router = useRouter();
	const { loggedOut } = useLocalSearchParams();
	const palette = usePalette();
	const [lang, setLang] = useState("English");
	const [username, setUsername] = useState("");
	const [pin, setPin] = useState("");
	const [help, setHelp] = useState(false);
	const [loading, setLoading] = useState(true);
	const [loginLoading, setLoginLoading] = useState(false);
	const [errorMessage, setErrorMessage] = useState("");
	const [fingerprintReady, setFingerprintReady] = useState(false);
	const [micHeld, setMicHeld] = useState(false);

	useEffect(() => {
		const timer = setTimeout(() => setLoading(false), 400);
		return () => clearTimeout(timer);
	}, []);

	// Show the fingerprint button only if this phone has a saved fingerprint login
	useEffect(() => {
		let active = true;
		(async () => {
			try {
				const ready =
					(await hasFingerprintLogin()) &&
					(await canUseFingerprint());
				if (active) setFingerprintReady(ready);
			} catch {
				if (active) setFingerprintReady(false);
			}
		})();
		return () => {
			active = false;
		};
	}, []);

	// Checks the username and PIN, then logs in. Used by typed and spoken login.
	const finishLogin = async (usernameValue, pinValue) => {
		setErrorMessage("");
		if (!usernameValue.trim()) {
			setErrorMessage("Enter your username.");
			return;
		}
		if (!/^\d{6}$/.test(pinValue)) {
			setErrorMessage("Enter your 6-digit PIN.");
			return;
		}
		try {
			setLoginLoading(true);
			await signIn(usernameValue, pinValue);
			await rememberForFingerprint(usernameValue, pinValue);
			router.replace("/home");
		} catch (error) {
			setErrorMessage(error.message);
		} finally {
			setLoginLoading(false);
		}
	};

	const login = () => finishLogin(username, pin);

	// Hold the mic and say your username, your 6-digit PIN, or both. Fills in what it
	// hears. Logs in once both the username and the PIN are filled.
	const voice = useHoldToRecord(async (result) => {
		const say = (text) => {
			setErrorMessage(text);
			void speakWithSettings(text);
		};
		if (result.kind === "empty") {
			say("Please hold the button while speaking your command.");
			return;
		}
		if (result.kind === "error") {
			say("I could not use the microphone. Please try again.");
			return;
		}
		let heard = null;
		try {
			heard = await extractLoginFromAudio(result.base64);
		} catch {
			heard = null;
		}
		const spokenUsername = heard?.username?.replace(/\s/g, "") ?? "";
		const spokenPin = /^\d{6}$/.test(heard?.pin ?? "") ? heard.pin : "";
		if (!spokenUsername && !spokenPin) {
			say(NOT_UNDERSTOOD);
			return;
		}

		const nextUsername = spokenUsername || username.replace(/\s/g, "");
		const nextPin = spokenPin || pin;
		if (spokenUsername) setUsername(spokenUsername);
		if (spokenPin) setPin(spokenPin);

		if (nextUsername && /^\d{6}$/.test(nextPin)) {
			await finishLogin(nextUsername, nextPin);
			return;
		}

		// Only one of the two so far: ask for the other one
		setErrorMessage("");
		void speakWithSettings(
			nextUsername
				? "Got your username. Now say your 6-digit PIN."
				: "Got your PIN. Now say your username.",
		);
	});

	// After logging out, say so
	useEffect(() => {
		if (loggedOut === "true") void speakWithSettings("Logged out successfully");
	}, [loggedOut]);

	const loginWithFingerprint = async () => {
		if (loginLoading) return;
		setErrorMessage("");
		try {
			const ok = await askFingerprint("Log in to VoiceBank");
			if (!ok) return;

			const saved = await readFingerprintLogin();
			if (!saved) {
				setFingerprintReady(false);
				setErrorMessage(
					"Log in with your PIN once to use fingerprint.",
				);
				return;
			}

			setLoginLoading(true);
			await signIn(saved.username, saved.pin);
			await rememberForFingerprint(saved.username, saved.pin);
			router.replace("/home");
		} catch {
			setErrorMessage("Could not log in with fingerprint. Use your PIN.");
		} finally {
			setLoginLoading(false);
		}
	};

	if (loading) return <LoginSkeleton />;

	return (
		<Screen bottom={32}>
			<KeyboardAvoidingView
				className="flex-1"
				behavior={Platform.OS === "ios" ? "padding" : "height"}
			>
				<ScrollView
					className="flex-1"
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					contentContainerStyle={{
						flexGrow: 1,
						paddingTop: 8,
						paddingBottom: 32,
					}}
				>
					<View className="flex-row items-center justify-between">
						<Logo width={150} height={70} />
						<Pressable
							onPress={() => setHelp(true)}
							accessibilityRole="button"
							accessibilityLabel="Help"
							className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-line-d dark:bg-surface-d"
						>
							<MaterialCommunityIcons
								name="help-circle-outline"
								size={25}
								color={palette.ink}
							/>
						</Pressable>
					</View>
					<Text className="mt-7 font-outfit-b text-[34px] leading-[42px] text-ink dark:text-ink-d">
						Welcome Back!
					</Text>
					{loggedOut === "true" && (
						<View
							accessibilityRole="alert"
							className="mt-4 rounded-2xl border border-[#9BCB3C] bg-[#E7F1CF] px-4 py-3 dark:bg-[#263818]"
						>
							<Text className="font-outfit-sb text-[14px] text-[#416B08] dark:text-[#C9DDA0]">
								Logged out successfully
							</Text>
						</View>
					)}

					<Text className="mt-8 font-outfit-md text-[14px] text-ink dark:text-ink-d">
						Language
					</Text>
					<ScrollView
						horizontal
						className="mt-4"
						style={{ flexGrow: 0, flexShrink: 0, height: 56 }}
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={{ gap: 12, paddingRight: 8 }}
					>
						{LANGS.map((l) => (
							<Chip
								key={l}
								label={l}
								active={lang === l}
								disabled={l !== "English"}
								badge={
									l !== "English" ? "Coming soon" : undefined
								}
								onPress={() => setLang(l)}
							/>
						))}
					</ScrollView>

					<Field
						label="Username"
						placeholder="Enter your username"
						autoCapitalize="none"
						autoCorrect={false}
						value={username}
						onChangeText={(v) => setUsername(v.replace(/\s/g, ""))}
						className="mt-6"
					/>

					<Text className="mb-3 mt-6 font-outfit-md text-[15px] text-ink dark:text-ink-d">
						Enter your 6-digit PIN
					</Text>
					<PinBoxes value={pin} onChange={setPin} masked />

					{!!errorMessage && (
						<Text className="mt-3 font-outfit text-[13px] text-red-500">
							{errorMessage}
						</Text>
					)}

					<View className="mt-7 w-full flex-row items-center gap-3">
						<Btn
							label="Login"
							variant="auth"
							onPress={login}
							loading={loginLoading}
							className="h-[60px] flex-1 rounded-2xl"
						/>
						{fingerprintReady && (
							<Pressable
								onPress={loginWithFingerprint}
								disabled={loginLoading}
								accessibilityRole="button"
								accessibilityLabel="Log in with fingerprint"
								className="h-[60px] w-[60px] items-center justify-center rounded-2xl border-2 border-line bg-surface active:opacity-80 dark:border-line-d dark:bg-surface-d"
							>
								<MaterialCommunityIcons
									name="fingerprint"
									size={30}
									color={palette.ink}
								/>
							</Pressable>
						)}
						<Pressable
							onPressIn={() => {
								setMicHeld(true);
								voice.press();
							}}
							onPressOut={() => {
								setMicHeld(false);
								voice.release();
							}}
							disabled={loginLoading}
							accessibilityRole="button"
							accessibilityLabel="Hold to say your username or PIN"
							className={`h-[60px] w-[60px] items-center justify-center rounded-2xl border-2 ${
								micHeld
									? "border-primary bg-primary dark:border-primary-d dark:bg-primary-d"
									: "border-line bg-surface active:opacity-80 dark:border-line-d dark:bg-surface-d"
							}`}
						>
							{micHeld ? (
								<Text className="font-outfit-b text-[26px] text-white dark:text-on-primary-d">
									...
								</Text>
							) : (
								<MaterialCommunityIcons
									name="microphone"
									size={30}
									color={palette.ink}
								/>
							)}
						</Pressable>
					</View>

					<Pressable
						onPress={() => router.push("/(auth)/signup")}
						accessibilityRole="button"
						className="mt-5 items-center py-2"
					>
						<Text className="font-outfit text-[14px] text-muted dark:text-muted-d">
							Don't have an account?{" "}
							<Text className="font-outfit-sb text-primary dark:text-primary-d">
								Create an account
							</Text>
						</Text>
					</Pressable>

					<HelpSheet
						visible={help}
						onClose={() => setHelp(false)}
						title="How to log in"
						steps={HELP_STEPS}
					/>
				</ScrollView>
			</KeyboardAvoidingView>
		</Screen>
	);
}
