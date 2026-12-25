import { useEffect, useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	View,
	useColorScheme,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { Field } from "../../components/field";
import { Btn, Chip, Screen, usePalette } from "../../components/ui";
import { supabase } from "@/components/lib/supabase";
import { HelpSheet } from "../../components/HelpSheet";

// Must match the bank_name check on the accounts table (see accounts.sql)
const BANKS = ["Zenith Bank", "UBA", "Access Bank", "Eco Bank", "GT Bank"];

// Where to go once the bank is linked
const HOME_ROUTE = "/home";

// Shown in the help sheet, and read aloud by "Listen to instructions"
const HELP_STEPS = [
	"Choose your bank from the list.",
	"Type your 10-digit account number.",
	"Tap Confirm and link account.",
	"After your account is linked, you will go to your home page.",
];

// PLACEHOLDER: there is no real bank lookup yet. This returns the user's own
// username so the screen can be tested end to end. Replace it with a real
// account name enquiry (for example a Supabase Edge Function that calls a
// payments provider) before using real accounts.
async function resolveAccountName(bank, accountNumber) {
	const { data } = await supabase.auth.getUser();
	await new Promise((resolve) => setTimeout(resolve, 600));
	return data.user?.user_metadata?.username || "Account holder";
}

export default function LinkBank() {
	const router = useRouter();
	const p = usePalette();
	const dark = useColorScheme() === "dark";
	const [bank, setBank] = useState("");
	const [accountNumber, setAccountNumber] = useState("");
	const [accountName, setAccountName] = useState("");
	const [linking, setLinking] = useState(false);
	const [errorMessage, setErrorMessage] = useState("");
	const [help, setHelp] = useState(false);

	// This page needs a signed-in user (signup creates the session)
	useEffect(() => {
		supabase.auth.getUser().then(({ data }) => {
			if (!data.user) router.replace("/(auth)/login");
		});
	}, []);

	const pickBank = (b) => {
		setBank(b);
		setAccountName("");
		setErrorMessage("");
	};

	const changeNumber = (value) => {
		setAccountNumber(value.replace(/\D/g, "").slice(0, 10));
		setAccountName("");
		setErrorMessage("");
	};

	const inputProblem = () => {
		if (!bank) return "Please choose your bank.";
		if (!/^\d{10}$/.test(accountNumber))
			return "Account number must be 10 digits.";
		return "";
	};

	const linkAccount = async () => {
		setErrorMessage("");
		const problem = inputProblem();
		if (problem) {
			setErrorMessage(problem);
			return;
		}
		try {
			setLinking(true);
			const resolvedName = accountName || await resolveAccountName(bank, accountNumber);
			setAccountName(resolvedName);
			const { error } = await supabase.rpc("link_bank_account", {
				p_bank_name: bank,
				p_account_number: accountNumber,
				p_account_name: resolvedName,
			});
			if (error) throw error;
			router.replace(HOME_ROUTE);
		} catch (error) {
			setErrorMessage(error.message || "Could not link your account.");
		} finally {
			setLinking(false);
		}
	};

	// Colours for the account card (swap for your theme tokens if you have them)
	const cardBg = dark ? "#1B2A18" : "#14210F";
	const cardLabel = dark ? "#9DB58A" : "#B9D49A";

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
						Step 2 of 2: Link your bank
					</Text>

					<Text className="mt-4 font-outfit-md text-[14px] text-ink dark:text-ink-d">
						Your bank
					</Text>
					<ScrollView
						horizontal
						className="mt-[11px]"
						style={{ flexGrow: 0, flexShrink: 0, height: 56 }}
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={{ gap: 12, paddingRight: 8 }}
					>
						{BANKS.map((b) => (
							<Chip
								key={b}
								label={b}
								active={bank === b}
								onPress={() => pickBank(b)}
							/>
						))}
					</ScrollView>

					<Field
						label="Account number"
						placeholder="Enter your account number"
						keyboardType="number-pad"
						value={accountNumber}
						onChangeText={changeNumber}
						className="mt-6"
					/>

					{!!accountName && (
						<View
							style={{
								backgroundColor: cardBg,
								borderRadius: 20,
								paddingHorizontal: 20,
								paddingVertical: 18,
								marginTop: 20,
								gap: 12,
							}}
						>
							<View style={{ flexDirection: "row", justifyContent: "space-between" }}>
								<Text className="font-outfit text-[14px]" style={{ color: cardLabel }}>
									Account name
								</Text>
								<Text className="font-outfit-sb text-[15px]" style={{ color: "#FFFFFF" }}>
									{accountName}
								</Text>
							</View>
							<View style={{ flexDirection: "row", justifyContent: "space-between" }}>
								<Text className="font-outfit text-[14px]" style={{ color: cardLabel }}>
									Bank
								</Text>
								<Text className="font-outfit-sb text-[15px]" style={{ color: "#FFFFFF" }}>
									{bank}
								</Text>
							</View>
						</View>
					)}

					{!!errorMessage && (
						<Text className="mt-4 font-outfit text-[13px] text-red-500">
							{errorMessage}
						</Text>
					)}

					<View className="flex-1" />
					<Btn
						label="Confirm and link account"
						onPress={linkAccount}
						loading={linking}
						className="mt-6"
					/>
				</ScrollView>
			</KeyboardAvoidingView>
			<HelpSheet
				visible={help}
				onClose={() => setHelp(false)}
				title="How to link your bank"
				steps={HELP_STEPS}
			/>
		</Screen>
	);
}
