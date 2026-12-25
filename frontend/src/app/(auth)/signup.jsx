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
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";

import { Field } from "../../components/field";
import { PinBoxes } from "../../components/PinBoxes";
import { Btn, Screen, usePalette } from "../../components/ui";
import { supabase } from "@/components/lib/supabase";
import { HelpSheet } from "../../components/HelpSheet";

// Key the old version used to store the draft on the phone. Cleared below.
const OLD_DRAFT_KEY = "voicebank-signup-draft";

// Route of the "Link your bank" screen (link-bank.jsx)
const LINK_BANK_ROUTE = "/(auth)/link-bank";

// Shown in the help sheet, and read aloud by "Listen to instructions"
const HELP_STEPS = [
	"Choose a username with no spaces.",
	"Enter your email address and phone number.",
	"Create a 6-digit transaction PIN.",
	"Tap Continue, then choose your bank and enter your account number.",
];

// Writes username, phone and the hashed PIN into public.users via the
// save_signup_profile RPC. The PIN is hashed inside the database (pin_hash),
// and the email is read from auth.users, so it is not sent here.
async function saveSignupProfile({ name, phone, pin }) {
	const { error } = await supabase.rpc("save_signup_profile", {
		p_username: name.trim(),
		p_phone: phone.trim(),
		p_transaction_pin: pin,
	});
	if (error) throw error;
}

export default function Signup() {
	const router = useRouter();
	const p = usePalette();
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [pin, setPin] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [errorMessage, setErrorMessage] = useState("");
	const [help, setHelp] = useState(false);

	// Remove signup details saved on the phone by the old version
	useEffect(() => {
		SecureStore.deleteItemAsync(OLD_DRAFT_KEY).catch(() => {});
	}, []);

	const createAccount = async () => {
		setErrorMessage("");
		if (!name.trim() || !email.trim() || !phone.trim()) {
			setErrorMessage("Please fill in all your details.");
			return;
		}
		if (/\s/.test(name)) {
			setErrorMessage("Username cannot contain spaces.");
			return;
		}
		if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
			setErrorMessage("Please enter a valid email address.");
			return;
		}
		if (!/^\d{6}$/.test(pin)) {
			setErrorMessage("Your transaction PIN must contain 6 digits.");
			return;
		}
		try {
			setSubmitting(true);

			// The PIN is also the password, so the user can log in with username + PIN
			const { data, error } = await supabase.auth.signUp({
				email: email.trim().toLowerCase(),
				password: pin,
				options: {
					data: { username: name.trim(), phone: phone.trim() },
				},
			});
			if (error) throw error;
			if (!data.session) {
				throw new Error(
					"Email confirmation is still on in Supabase. Turn off 'Confirm email' under Authentication > Providers > Email.",
				);
			}

			await saveSignupProfile({ name, phone, pin });
			router.replace(LINK_BANK_ROUTE);
		} catch (error) {
			setErrorMessage(error.message || "Could not create your account.");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Screen bottom={40}>
			<KeyboardAvoidingView
				className="flex-1"
				behavior={Platform.OS === "ios" ? "padding" : "height"}
			>
				<ScrollView
					className="flex-1"
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					showsVerticalScrollIndicator={false}
					contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
				>
					{/* Back button, title and the "?" that opens the help sheet */}
					<View className="mt-2 flex-row items-center">
						<Pressable
							onPress={() => router.back()}
							accessibilityRole="button"
							accessibilityLabel="Go back"
							className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d"
						>
							<MaterialCommunityIcons
								name="chevron-left"
								size={27}
								color={p.dark ? "#E8EEDD" : p.ink}
							/>
						</Pressable>
						<Text className="ml-3 flex-1 font-outfit-b text-[22px] leading-[28px] text-ink dark:text-[#F2F5EB]">
							Sign Up
						</Text>
						<Pressable
							onPress={() => setHelp(true)}
							accessibilityRole="button"
							accessibilityLabel="Help"
							className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-primary-d dark:bg-surface-d"
						>
							<MaterialCommunityIcons
								name="help-circle-outline"
								size={25}
								color={p.dark ? "#E8EEDD" : p.ink}
							/>
						</Pressable>
					</View>
					<Text className="mt-3.5 font-outfit text-[14px] text-muted dark:text-muted-d">
						Step 1 of 2: Your details
					</Text>

					<Field
						label="Username"
						placeholder="Create a username (no spaces)"
						autoCapitalize="none"
						autoCorrect={false}
						value={name}
						onChangeText={(v) => setName(v.replace(/\s/g, ""))}
						className="mt-4"
					/>
					<Field
						label="Email address"
						placeholder="Enter your email address"
						keyboardType="email-address"
						autoCapitalize="none"
						value={email}
						onChangeText={setEmail}
					/>
					<Field
						label="Phone number"
						placeholder="Enter your phone number"
						keyboardType="phone-pad"
						value={phone}
						onChangeText={setPhone}
					/>
					<Text className="mb-2.5 mt-5 font-outfit-md text-[15px] text-ink dark:text-ink-d">
						Create your 6-digit transaction PIN
					</Text>
					<PinBoxes value={pin} onChange={setPin} masked />
					<Text className="mt-2 font-outfit text-[12px] text-muted dark:text-muted-d">
						This PIN will be used to authorize transactions.
					</Text>

					{!!errorMessage && (
						<Text className="mt-4 font-outfit text-[13px] text-red-500">
							{errorMessage}
						</Text>
					)}
					<View className="flex-1" />
					<Btn
						label="Continue"
						onPress={createAccount}
						loading={submitting}
					/>
				</ScrollView>
			</KeyboardAvoidingView>
			<HelpSheet
				visible={help}
				onClose={() => setHelp(false)}
				title="How to sign up"
				steps={HELP_STEPS}
			/>
		</Screen>
	);
}