import { useEffect, useState } from "react";
import {
	Alert,
	Keyboard,
	Pressable,
	ScrollView,
	Text,
	TextInput,
	View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { BottomNav } from "../components/BottomNav";
import { Chip, Screen, usePalette } from "../components/ui";
import { HoldToSpeak } from "../components/HoldToSpeak";
import {
	RecipientLookupSkeleton,
	TransferSkeleton,
} from "../components/skeletons";
import { supabase } from "@/components/lib/supabase";
import { HelpSheet } from "../components/HelpSheet";
// Shown to the user. The real fee is charged inside the transfer_money
// function in Supabase, so keep both numbers the same.
const TRANSFER_FEE = 10;
const BANKS = ["Zenith Bank", "UBA", "Access Bank", "Eco Bank", "GT Bank"];

type Recipient = { name: string; bank: string; isOwn: boolean };

export default function SendMoney() {
	const router = useRouter();
	const p = usePalette();
	const [bank, setBank] = useState("");
	const [accountNumber, setAccountNumber] = useState("");
	const [amount, setAmount] = useState("");
	const [recipient, setRecipient] = useState<Recipient | null>(null);
	const [lookingUp, setLookingUp] = useState(false);
	const [lookupFailed, setLookupFailed] = useState(false);
	const amountValue = Number(amount.replace(/,/g, ""));
	const canContinue =
		!!bank &&
		accountNumber.length === 10 &&
		!!recipient &&
		!recipient.isOwn &&
		amountValue > 0;
	const [help, setHelp] = useState(false);

	const HELP_STEPS = [
		"Choose the recipient’s bank.",
		"Type their 10-digit account number and check the name that appears.",
		`Enter the amount. A fee of ${TRANSFER_FEE} naira is added.`,
		"Tap Continue, then enter your PIN to confirm.",
	];

	// Look up the recipient only after both the bank and 10-digit number are set.
	useEffect(() => {
		setRecipient(null);
		setLookupFailed(false);
		setLookingUp(false);
		if (!bank || accountNumber.length !== 10) return;

		let active = true;
		setLookingUp(true);
		supabase
			.rpc("lookup_account", { p_account_number: accountNumber })
			.then(({ data, error }: { data: any; error: any }) => {
				if (!active) return;
				setLookingUp(false);
				const row = Array.isArray(data) ? data[0] : null;
				if (
					error ||
					!row ||
					String(row.bank_name).trim().toLowerCase() !==
						bank.toLowerCase()
				) {
					setLookupFailed(true);
					return;
				}
				setRecipient({
					name: row.account_name || "Account holder",
					bank: row.bank_name,
					isOwn: !!row.is_own,
				});
			});

		return () => {
			active = false;
		};
	}, [accountNumber, bank]);

	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const timer = setTimeout(() => setLoading(false), 400);
		return () => clearTimeout(timer);
	}, []);

	const continueTransfer = () => {
		if (!canContinue || !recipient) {
			Alert.alert(
				"Check transfer details",
				"Choose a bank, enter a valid 10-digit account number, and enter an amount greater than zero.",
			);
			return;
		}
		Keyboard.dismiss();
		router.push({
			pathname: "/confirm-transfer",
			params: {
				accountNumber,
				recipient: recipient.name,
				bank: recipient.bank,
				amount: String(amountValue),
			},
		});
	};

	if (loading) return <TransferSkeleton />;
	return (
		<Screen bottom={0} footer={<BottomNav active="transfer" />}>
			<ScrollView
				className="flex-1"
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
			>
				<View className="mt-2 flex-row items-center">
					<Text className="flex-1 font-outfit-b text-[25px] text-ink dark:text-ink-d">
						Send money
					</Text>
					<Pressable
						onPress={() => setHelp(true)}
						accessibilityRole="button"
						accessibilityLabel="Help"
						className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface dark:border-line-d dark:bg-surface-d"
					>
						<MaterialCommunityIcons
							name="help-circle-outline"
							size={25}
							color={p.primary}
						/>
					</Pressable>
				</View>
				<Text className="mt-2 font-outfit text-[15px] leading-[22px] text-muted dark:text-muted-d">
					Enter the recipient’s account and how much you want to send.
				</Text>

				<View className="mt-7 rounded-[24px] border-2 border-line bg-surface p-5 dark:border-line-d dark:bg-surface-d">
					<Text className="font-outfit-sb text-[15px] text-ink dark:text-ink-d">
						Recipient details
					</Text>
					<Text className="mb-2.5 mt-5 font-outfit-md text-[14px] text-ink dark:text-ink-d">
						Bank name
					</Text>
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={{ gap: 12, paddingRight: 8 }}
					>
						{BANKS.map((name) => (
							<Chip
								key={name}
								label={name}
								active={bank === name}
								onPress={() => {
									setBank(name);
									setRecipient(null);
									setLookupFailed(false);
								}}
							/>
						))}
					</ScrollView>
					<Text className="mb-2.5 mt-5 font-outfit-md text-[14px] text-ink dark:text-ink-d">
						Account number
					</Text>
					<TextInput
						value={accountNumber}
						onChangeText={(value) =>
							setAccountNumber(
								value.replace(/\D/g, "").slice(0, 10),
							)
						}
						placeholder="Enter 10-digit account number"
						placeholderTextColor={p.placeholder}
						keyboardType="number-pad"
						maxLength={10}
						accessibilityLabel="Recipient account number"
						className="h-[58px] rounded-2xl border-2 border-line bg-bg px-4 font-outfit text-[16px] text-ink dark:border-line-d dark:bg-bg-d dark:text-ink-d"
					/>
					{lookingUp ? (
						<RecipientLookupSkeleton />
					) : recipient && recipient.isOwn ? (
						<Text className="mt-2 font-outfit text-[13px] text-danger dark:text-danger-d">
							You can’t send money to your own account.
						</Text>
					) : recipient ? (
						<View className="mt-3 flex-row items-center rounded-2xl bg-[#EEF5DC] px-4 py-3 dark:bg-[#243519]">
							<MaterialCommunityIcons
								name="check-circle"
								size={22}
								color={p.primary}
							/>
							<View className="ml-3 flex-1">
								<Text className="font-outfit-sb text-[15px] text-ink dark:text-ink-d">
									{recipient.name}
								</Text>
								<Text className="mt-0.5 font-outfit text-[13px] text-muted dark:text-muted-d">
									{recipient.bank}
								</Text>
							</View>
						</View>
					) : lookupFailed ? (
						<Text className="mt-2 font-outfit text-[13px] text-danger dark:text-danger-d">
							We couldn’t find this account at {bank}. Check the
							bank and account number.
						</Text>
					) : null}

					<Text className="mb-2.5 mt-6 font-outfit-md text-[14px] text-ink dark:text-ink-d">
						Amount to send
					</Text>
					<View className="h-[66px] flex-row items-center rounded-2xl border-2 border-line bg-bg px-4 dark:border-line-d dark:bg-bg-d">
						<Text className="mr-3 font-outfit-b text-[22px] text-muted dark:text-muted-d">
							₦
						</Text>
						<TextInput
							value={amount}
							onChangeText={(value) =>
								setAmount(
									value
										.replace(/[^\d.]/g, "")
										.replace(/(\..*)\./g, "$1")
										.replace(/^(\d*\.\d{0,2}).*/, "$1"),
								)
							}
							placeholder="0.00"
							placeholderTextColor={p.placeholder}
							keyboardType="decimal-pad"
							accessibilityLabel="Transfer amount in naira"
							className="flex-1 font-outfit-b text-[25px] text-ink dark:text-ink-d"
						/>
					</View>
					<Text className="mt-2 font-outfit text-[12px] text-muted dark:text-muted-d">
						Transfer fee: ₦{TRANSFER_FEE.toFixed(2)}
					</Text>
				</View>

				<HoldToSpeak className="mt-4" />

				<Pressable
					onPress={continueTransfer}
					accessibilityRole="button"
					accessibilityState={{ disabled: !canContinue }}
					className={`mt-6 h-[58px] flex-row items-center justify-center rounded-full ${canContinue ? "bg-[#9BCB3C]" : "bg-[#B9C4AA] dark:bg-[#46523C]"}`}
				>
					<Text
						className={`font-outfit-sb text-[16px] ${canContinue ? "text-[#17210F]" : "text-[#65705B] dark:text-[#CFD6C5]"}`}
					>
						Continue
					</Text>
					<MaterialCommunityIcons
						name="arrow-right"
						size={20}
						color={canContinue ? "#17210F" : p.placeholder}
						style={{ marginLeft: 8 }}
					/>
				</Pressable>
			</ScrollView>
			<HelpSheet
				visible={help}
				onClose={() => setHelp(false)}
				title="How to send money"
				steps={HELP_STEPS}
			/>
		</Screen>
	);
}
