import { supabase } from "@/components/lib/supabase";
import {
	askFingerprint,
	canUseFingerprint,
	clearFingerprintLogin,
	saveFingerprintLogin,
} from "@/components/lib/biometric";
import {
	DEFAULT_SPEED,
	DEFAULT_VOLUME,
	rateFromSpeed,
	volumeFromLevel,
} from "@/components/lib/voiceSettings";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Speech from "expo-speech";
import { useColorScheme } from "nativewind";
import { useEffect, useState } from "react";
import {
	Pressable,
	ScrollView,
	Text,
	View,
	type GestureResponderEvent,
} from "react-native";
import { BottomNav } from "../components/BottomNav";
import { AccountSkeleton } from "../components/skeletons";
import { Chip, InfoRow, Screen, Toggle, usePalette } from "../components/ui";
import { HelpSheet } from "../components/HelpSheet";
import { PinBoxes } from "../components/PinBoxes";
import { useVoiceCommand } from "../components/lib/voiceCommand";

const row =
	"flex-row items-center justify-between rounded-2xl border-2 border-line bg-surface px-4 dark:border-line-d dark:bg-surface-d";
const label = "font-outfit-md text-[15px] text-ink dark:text-ink-d";
const rowText = "font-outfit-md text-[16px] text-ink dark:text-ink-d";

type Mode = "light" | "dark" | "system";

type Details = {
	username: string;
	accountNumber: string;
	phone: string;
	email: string;
};

// The three settings columns this page saves on the users table
type SettingColumn = "voice_speed" | "voice_volume" | "fingerprint_enabled";

// The users table stores the theme as 'device', 'light' or 'dark'
const modeFromDb = (value?: string | null): Mode =>
	value === "light" || value === "dark" ? value : "system";
const modeToDb = (mode: Mode) => (mode === "system" ? "device" : mode);

// Steps shown when the ? on the profile page is tapped
const PEOPLE_LINK_STEPS = [
	"Tap Money Transfer on the home page.",
	"Type the person's 10-digit account number and check the name that appears.",
	"Enter the amount, tap Continue, then enter your 6-digit PIN to confirm.",
];

// Questions and answers for the FAQ section. If the transfer fee or the PIN
// lock rules change in Supabase (transfer_money), update these answers too.
const FAQS = [
	{
		q: "How do I send money?",
		a: "Tap Money Transfer on the home page. Choose the recipient’s bank, type their 10-digit account number and check the name that appears. Enter the amount, tap Continue, then enter your 6-digit transaction PIN to confirm.",
	},
	{
		q: "Is there a fee for transfers?",
		a: "Yes. Every transfer has a fee of 10 naira. You can see it before you confirm, and the total taken from your account is the amount plus the fee.",
	},
	{
		q: "What happens if I enter the wrong PIN?",
		a: "The app tells you how many attempts you have left. After 5 wrong attempts, transfers are locked for 15 minutes. After that you can try again.",
	},
	{
		q: "Why can’t I find the recipient’s account?",
		a: "Check that you chose the right bank and typed all 10 digits. You can only send money to accounts that are linked in VoiceBank.",
	},
	{
		q: "How do I see my past transfers?",
		a: "Tap Transaction History on the home page. You will see the money you sent and received, newest first. Tap Date, Type or Amount to sort the list.",
	},
];

function VoiceRange({
	label: title,
	value,
	onChange,
	onCommit,
}: {
	label: string;
	value: number;
	// called while the finger moves (updates the number on screen)
	onChange: (value: number) => void;
	// called once when the finger lifts (saves the value)
	onCommit: (value: number) => void;
}) {
	const [trackWidth, setTrackWidth] = useState(1);
	const valueFromEvent = (event: GestureResponderEvent) =>
		Math.round(
			Math.min(
				100,
				Math.max(0, (event.nativeEvent.locationX / trackWidth) * 100),
			),
		);

	return (
		<View
			className={`mt-2.5 rounded-2xl border-2 border-line bg-surface px-4 py-3 dark:border-line-d dark:bg-surface-d`}
		>
			<View className="flex-row items-center justify-between">
				<Text className={rowText}>{title}</Text>
				<Text className="font-outfit-md text-[13px] text-muted dark:text-muted-d">
					{value}%
				</Text>
			</View>
			<View
				accessibilityRole="adjustable"
				accessibilityLabel={title}
				accessibilityValue={{ min: 0, max: 100, now: value }}
				accessibilityActions={[
					{ name: "increment" },
					{ name: "decrement" },
				]}
				onAccessibilityAction={({ nativeEvent }) => {
					let next = value;
					if (nativeEvent.actionName === "increment")
						next = Math.min(100, value + 5);
					if (nativeEvent.actionName === "decrement")
						next = Math.max(0, value - 5);
					if (next === value) return;
					onChange(next);
					onCommit(next);
				}}
				onStartShouldSetResponder={() => true}
				onMoveShouldSetResponder={() => true}
				onResponderGrant={(event) => onChange(valueFromEvent(event))}
				onResponderMove={(event) => onChange(valueFromEvent(event))}
				onResponderRelease={(event) => onCommit(valueFromEvent(event))}
				onLayout={(event) =>
					setTrackWidth(Math.max(1, event.nativeEvent.layout.width))
				}
				className="mt-2 h-9 justify-center"
			>
				<View className="h-2 overflow-visible rounded-full bg-[#DDE6CD] dark:bg-[#3B4E18]">
					<View
						style={{ width: `${value}%` }}
						className="h-2 rounded-full bg-primary dark:bg-primary-d"
					/>
					<View
						style={{
							left: `${value}%`,
							transform: [{ translateX: -9 }, { translateY: -5 }],
						}}
						className="absolute h-[18px] w-[18px] rounded-full border-2 border-white bg-primary dark:border-bg-d dark:bg-primary-d"
					/>
				</View>
			</View>
		</View>
	);
}

export default function Account() {
	const p = usePalette();
	const router = useRouter();
	const voiceCommand = useVoiceCommand();
	const { setColorScheme } = useColorScheme();
	const [mode, setMode] = useState<Mode>("system");
	const [details, setDetails] = useState<Details | null>(null);
	const [errorMessage, setErrorMessage] = useState("");
	const [loggingOut, setLoggingOut] = useState(false);
	// Starts off; the real saved values replace these when the page loads
	const [finger, setFinger] = useState(false);
	const [fingerBusy, setFingerBusy] = useState(false);
	const [fingerNote, setFingerNote] = useState("");
	// PIN asked for when turning fingerprint on, so this phone can keep the login
	const [fingerPinOpen, setFingerPinOpen] = useState(false);
	const [fingerPin, setFingerPin] = useState("");
	const [volume, setVolume] = useState(DEFAULT_VOLUME);
	const [speed, setSpeed] = useState(DEFAULT_SPEED);
	const [loading, setLoading] = useState(true);
	// Which FAQ answer is open (only one at a time) and which one is being read aloud
	const [openFaq, setOpenFaq] = useState<number | null>(null);
	const [speakingFaq, setSpeakingFaq] = useState<number | null>(null);
	const [helpOpen, setHelpOpen] = useState(false);

	// Stop reading aloud if the user leaves the page
	useEffect(() => {
		return () => {
			void Speech.stop();
		};
	}, []);

	useEffect(() => {
		let active = true;

		const load = async () => {
			const { data: auth } = await supabase.auth.getUser();
			const user = auth?.user;
			if (!user) {
				router.replace("/(auth)/login" as never);
				return;
			}

			const [userRes, accountRes, settingsRes] = await Promise.all([
				supabase
					.from("users")
					.select("username, phone, email, theme_preference")
					.eq("user_id", user.id)
					.maybeSingle(),
				supabase
					.from("accounts")
					.select("account_number")
					.eq("user_id", user.id)
					.order("account_id", { ascending: true })
					.limit(1)
					.maybeSingle(),
				// Separate query, so a problem here never hides the profile card
				supabase
					.from("users")
					.select("voice_speed, voice_volume, fingerprint_enabled")
					.eq("user_id", user.id)
					.maybeSingle(),
			]);
			if (!active) return;

			if (userRes.error || accountRes.error) {
				setErrorMessage(
					"Could not load your details. Please try again.",
				);
			} else if (settingsRes.error) {
				setErrorMessage("Could not load your settings.");
			}

			setDetails({
				username: userRes.data?.username ?? "",
				accountNumber: accountRes.data?.account_number ?? "",
				phone: userRes.data?.phone ?? "",
				email: userRes.data?.email ?? user.email ?? "",
			});
			// Show the theme the user saved, not a fixed default
			setMode(modeFromDb(userRes.data?.theme_preference));
			setSpeed(settingsRes.data?.voice_speed ?? DEFAULT_SPEED);
			setVolume(settingsRes.data?.voice_volume ?? DEFAULT_VOLUME);
			setFinger(settingsRes.data?.fingerprint_enabled ?? false);
			setLoading(false);
		};

		load();
		return () => {
			active = false;
		};
	}, [router]);

	// Only runs when the user taps a theme chip: apply it and save it
	const pick = async (m: Mode) => {
		setMode(m);
		setColorScheme(m);
		setErrorMessage("");

		const { data: auth } = await supabase.auth.getUser();
		if (!auth?.user) return;
		const { error } = await supabase
			.from("users")
			.update({ theme_preference: modeToDb(m) })
			.eq("user_id", auth.user.id);
		if (error) setErrorMessage("Could not save your theme.");
	};

	// Saves one settings column. Returns true if it was saved.
	const saveSetting = async (
		column: SettingColumn,
		value: number | boolean,
	): Promise<boolean> => {
		const { data: auth } = await supabase.auth.getUser();
		if (!auth?.user) return false;
		const { error } = await supabase
			.from("users")
			.update({ [column]: value })
			.eq("user_id", auth.user.id);
		if (error) {
			setErrorMessage("Could not save your setting. Please try again.");
			return false;
		}
		return true;
	};

	// Says a short sentence so the user can hear the new speed or volume
	const playSample = (nextSpeed: number, nextVolume: number) => {
		void Speech.stop();
		setSpeakingFaq(null);
		Speech.speak("This is how I sound.", {
			language: "en-GB",
			rate: rateFromSpeed(nextSpeed),
			volume: volumeFromLevel(nextVolume),
		});
	};

	// Called when the finger lifts off a slider
	const commitSpeed = async (value: number) => {
		setErrorMessage("");
		playSample(value, volume);
		await saveSetting("voice_speed", value);
	};
	const commitVolume = async (value: number) => {
		setErrorMessage("");
		playSample(speed, value);
		await saveSetting("voice_volume", value);
	};

	// Fingerprint only unlocks the login page. Turning it on checks the phone
	// has a fingerprint, asks for it once, then saves the choice.
	const toggleFingerprint = async () => {
		if (fingerBusy) return;
		setErrorMessage("");
		setFingerNote("");
		const next = !finger;

		if (next) {
			if (!(await canUseFingerprint())) {
				setErrorMessage(
					"Add a fingerprint in your phone's settings first, then try again.",
				);
				return;
			}
			const ok = await askFingerprint("Turn on fingerprint login");
			if (!ok) return;
			// Turning on needs the PIN too; see confirmFingerprintPin
			setFingerPin("");
			setFingerPinOpen(true);
			return;
		}

		setFingerBusy(true);
		setFinger(next);
		const saved = await saveSetting("fingerprint_enabled", next);
		if (!saved) {
			setFinger(!next);
		} else {
			// Remove the login this phone was keeping for fingerprint
			await clearFingerprintLogin();
		}
		setFingerBusy(false);
	};

	// Checks the PIN, then turns fingerprint on and keeps the login on this phone.
	// Without this the fingerprint buttons have no PIN to use.
	const confirmFingerprintPin = async () => {
		if (fingerBusy) return;
		setErrorMessage("");
		if (!/^\d{6}$/.test(fingerPin)) {
			setErrorMessage("Enter your 6-digit PIN.");
			return;
		}
		if (!details?.email || !details?.username) {
			setErrorMessage("Could not load your details. Please try again.");
			return;
		}
		setFingerBusy(true);
		const { error } = await supabase.auth.signInWithPassword({
			email: details.email,
			password: fingerPin,
		});
		if (error) {
			setErrorMessage("Incorrect PIN.");
			setFingerPin("");
			setFingerBusy(false);
			return;
		}
		const saved = await saveSetting("fingerprint_enabled", true);
		if (saved) {
			await saveFingerprintLogin(details.username, fingerPin);
			setFinger(true);
			setFingerPinOpen(false);
			setFingerPin("");
		}
		setFingerBusy(false);
	};

	const cancelFingerprintPin = () => {
		setFingerPinOpen(false);
		setFingerPin("");
		setErrorMessage("");
	};

	// Tapping a question opens its answer and closes the one that was open.
	// Tapping the open question again closes it.
	const toggleFaq = (i: number) =>
		setOpenFaq((current) => (current === i ? null : i));

	// Speaker icon: reads the question and its answer, or stops if already reading it
	const readFaq = (i: number) => {
		if (speakingFaq === i) {
			void Speech.stop();
			setSpeakingFaq(null);
			return;
		}
		void Speech.stop();
		setSpeakingFaq(i);
		// Only clear the icon if this question is still the one marked as speaking
		const finished = () =>
			setSpeakingFaq((current) => (current === i ? null : current));
		Speech.speak(`${FAQS[i].q}. ${FAQS[i].a}`, {
			language: "en-GB",
			rate: rateFromSpeed(speed),
			volume: volumeFromLevel(volume),
			onDone: finished,
			onStopped: finished,
			onError: finished,
		});
	};

	const logOut = async () => {
		if (loggingOut) return;
		setLoggingOut(true);
		setErrorMessage("");
		// 'local' ends the session on this phone even if the network is slow
		const { error } = await supabase.auth.signOut({ scope: "local" });
		if (error) {
			setErrorMessage("Could not log out. Please try again.");
			setLoggingOut(false);
			return;
		}
		router.replace({
			pathname: "/(auth)/login",
			params: { loggedOut: "true" },
		} as never);
	};

	if (loading) return <AccountSkeleton />;

	return (
		<Screen bottom={0} footer={<BottomNav active="profile" />}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }}
			>
				<View className="mt-2 flex-row items-center">
					<Text numberOfLines={1} className="flex-1 font-outfit-b text-[22px] leading-[28px] text-ink dark:text-ink-d">
						Profile &amp; Account Settings
					</Text>
					<Pressable
						onPress={() => setHelpOpen(true)}
						accessibilityRole="button"
						accessibilityLabel="Help"
						className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d"
					>
						<MaterialCommunityIcons
							name="help-circle-outline"
							size={26}
							color={p.dark ? "#E8EEDD" : p.ink}
						/>
					</Pressable>
				</View>
				<View className="mt-4 h-[146px] rounded-[28px] bg-card px-5 pt-[17px] dark:bg-card-d">
					<InfoRow
						label="Username"
						value={details?.username || "—"}
					/>
					<InfoRow
						label="Account number"
						value={details?.accountNumber || "—"}
					/>
					<InfoRow
						label="Phone number"
						value={details?.phone || "—"}
					/>
					<InfoRow
						label="Email address"
						value={details?.email || "—"}
					/>
				</View>

				{!!errorMessage && (
					<Text className="mt-3 font-outfit text-[13px] text-red-500">
						{errorMessage}
					</Text>
				)}

				<Pressable className={`mt-3.5 h-12 ${row}`}>
					<Text className={rowText}>Language</Text>
					<View className="flex-row items-center">
						<Text className="mr-1 font-outfit text-[15px] text-muted dark:text-muted-d">
							English
						</Text>
						<MaterialCommunityIcons
							name="chevron-right"
							size={22}
							color={p.ink}
						/>
					</View>
				</Pressable>

				<Text className={`mt-4 ${label}`}>Theme</Text>
				<View className="mt-2 flex-row gap-2.5">
					<Chip
						label="Light"
						active={mode === "light"}
						onPress={() => pick("light")}
					/>
					<Chip
						label="Dark"
						active={mode === "dark"}
						onPress={() => pick("dark")}
					/>
					<Chip
						label="System"
						active={mode === "system"}
						onPress={() => pick("system")}
					/>
				</View>

				<Text className={`mt-[13px] ${label}`}>Authentication</Text>
				<View className={`mt-2 h-14 ${row}`}>
					<Text className={rowText}>Fingerprint</Text>
					<Toggle on={finger} onPress={toggleFingerprint} />
				</View>
				{!!fingerNote && (
					<Text className="mt-2 font-outfit text-[13px] text-muted dark:text-muted-d">
						{fingerNote}
					</Text>
				)}

				{fingerPinOpen && (
					<View className="mt-3 rounded-2xl border-2 border-line bg-surface p-4 dark:border-line-d dark:bg-surface-d">
						<Text className={label}>Enter your 6-digit PIN to turn on fingerprint</Text>
						<View className="mt-3">
							<PinBoxes value={fingerPin} onChange={setFingerPin} masked />
						</View>
						<View className="mt-4 flex-row gap-3">
							<Pressable
								onPress={cancelFingerprintPin}
								accessibilityRole="button"
								className="h-12 flex-1 items-center justify-center rounded-full border-2 border-line dark:border-line-d"
							>
								<Text className={rowText}>Cancel</Text>
							</Pressable>
							<Pressable
								onPress={confirmFingerprintPin}
								disabled={fingerBusy}
								accessibilityRole="button"
								className="h-12 flex-1 items-center justify-center rounded-full bg-[#9BCB3C] active:opacity-80"
							>
								<Text className="font-outfit-sb text-[16px] text-[#17210F]">Turn on</Text>
							</Pressable>
						</View>
					</View>
				)}

				<Text className={`mt-[5px] ${label}`}>Voice</Text>
				<VoiceRange
					label="Speaking speed"
					value={speed}
					onChange={setSpeed}
					onCommit={commitSpeed}
				/>
				<VoiceRange
					label="Volume"
					value={volume}
					onChange={setVolume}
					onCommit={commitVolume}
				/>

				<Text className={`mt-4 ${label}`}>FAQ</Text>
				{FAQS.map((item, i) => {
					const isOpen = openFaq === i;
					const isSpeaking = speakingFaq === i;
					return (
						<View
							key={item.q}
							className="mt-2.5 rounded-2xl border-2 border-line bg-surface dark:border-line-d dark:bg-surface-d"
						>
							<View className="flex-row items-center">
								<Pressable
									onPress={() => toggleFaq(i)}
									accessibilityRole="button"
									accessibilityState={{ expanded: isOpen }}
									className="min-h-[56px] flex-1 flex-row items-center py-3 pl-4 pr-2"
								>
									<Text className={`${rowText} mr-2 flex-1`}>
										{item.q}
									</Text>
									<MaterialCommunityIcons
										name={
											isOpen
												? "chevron-up"
												: "chevron-down"
										}
										size={22}
										color={p.ink}
									/>
								</Pressable>
								<Pressable
									onPress={() => readFaq(i)}
									hitSlop={6}
									accessibilityRole="button"
									accessibilityLabel={
										isSpeaking
											? "Stop reading"
											: "Read this question and answer aloud"
									}
									className="h-14 w-12 items-center justify-center"
								>
									<MaterialCommunityIcons
										name={
											isSpeaking
												? "stop-circle-outline"
												: "volume-high"
										}
										size={22}
										color={p.primary}
									/>
								</Pressable>
							</View>
							{isOpen && (
								<Text className="px-4 pb-4 font-outfit text-[15px] leading-[22px] text-muted dark:text-muted-d">
									{item.a}
								</Text>
							)}
						</View>
					);
				})}

				<View className="h-4" />
				{voiceCommand.reply ? (
					<View
						accessibilityLiveRegion="polite"
						className="mt-3 rounded-2xl border-2 border-line bg-surface px-4 py-3 dark:border-line-d dark:bg-surface-d"
					>
						{voiceCommand.transcript ? (
							<Text className="font-outfit text-[13px] leading-[18px] text-muted dark:text-muted-d">
								You said: {voiceCommand.transcript}
							</Text>
						) : null}
						<Text className="mt-1 font-outfit-md text-[15px] leading-[21px] text-ink dark:text-ink-d">
							{voiceCommand.reply}
						</Text>
					</View>
				) : null}
				<View className="mt-3 flex-row gap-4">
					<Pressable
						onPress={logOut}
						disabled={loggingOut}
						accessibilityRole="button"
						className="h-16 flex-1 items-center justify-center rounded-full border-2 border-danger active:opacity-80 dark:border-danger-d"
					>
						<Text className="font-outfit-md text-[18px] text-danger dark:text-danger-d">
							{loggingOut ? "Logging out…" : "Log out"}
						</Text>
					</Pressable>
					<Pressable
						onPressIn={voiceCommand.press}
						onPressOut={voiceCommand.release}
						disabled={voiceCommand.phase === "thinking"}
						accessibilityRole="button"
						accessibilityLabel={
							voiceCommand.phase === "listening"
								? "Listening. Let go to send your command"
								: voiceCommand.phase === "thinking"
									? "Processing your command"
									: "Hold to speak a command"
						}
						className={`h-16 w-16 items-center justify-center rounded-full bg-primary active:opacity-80 dark:bg-primary-d ${voiceCommand.phase === "listening" ? "opacity-70" : ""}`}
					>
						<MaterialCommunityIcons
							name={voiceCommand.phase === "thinking" ? "timer-sand" : "microphone"}
							size={26}
							color={p.onPrimary}
						/>
					</Pressable>
				</View>
			</ScrollView>
			<HelpSheet
				visible={helpOpen}
				onClose={() => setHelpOpen(false)}
				title="How to use people's link"
				steps={PEOPLE_LINK_STEPS}
			/>
		</Screen>
	);
}
