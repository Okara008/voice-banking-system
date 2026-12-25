import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { BottomNav } from "../components/BottomNav";
import { HelpSheet } from "../components/HelpSheet";
import { HoldToSpeak } from "../components/HoldToSpeak";
import { HomeSkeleton } from "../components/skeletons";
import { Btn, IconName, Logo, Screen, usePalette } from "../components/ui";
import { supabase } from "@/components/lib/supabase";
import { useColorScheme } from "nativewind";

type Profile = {
	username: string;
	accountName: string;
	bankName: string;
	accountNumber: string;
	balance: number;
};

// Shown in the help sheet, and read aloud by "Listen to instructions"
const HELP_STEPS = [
	"Your balance and account number are shown on the green card. Tap the eye to hide or show your balance.",
	"Tap Money Transfer to send money to another account.",
	"Tap Transaction History to see the money you sent and received.",
	"Use the buttons at the bottom of the screen to move between pages.",
];

// 245300 -> "₦245,300.00"
function formatNaira(value: number) {
	const [whole, decimals] = Math.abs(value).toFixed(2).split(".");
	return `₦${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function formatDisplayName(value: string) {
	const name = value.trim().toLowerCase();
	return name ? name[0].toUpperCase() + name.slice(1) : name;
}

function Quick({
	icon,
	label,
	onPress,
}: {
	icon: IconName;
	label: string;
	onPress: () => void;
}) {
	const p = usePalette();
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			className="h-[110px] flex-1 justify-between rounded-3xl border-2 border-line bg-surface px-4 pb-[18px] pt-5 active:opacity-80 dark:border-line-d dark:bg-surface-d"
		>
			<MaterialCommunityIcons name={icon} size={24} color={p.primary} />
			<Text
				numberOfLines={1}
				className="font-outfit-md text-[15px] text-ink dark:text-ink-d"
			>
				{label}
			</Text>
		</Pressable>
	);
}

export default function Home() {
	const { setColorScheme } = useColorScheme();
	const p = usePalette();
	const router = useRouter();
	const [show, setShow] = useState(true);
	const [loading, setLoading] = useState(true);
	const [profile, setProfile] = useState<Profile | null>(null);
	const [errorMessage, setErrorMessage] = useState("");
	const [help, setHelp] = useState(false);

	const load = useCallback(async () => {
		setLoading(true);
		setErrorMessage("");

		// The session is created by login / signup. No session means go to login.
		const { data: auth } = await supabase.auth.getUser();
		const user = auth?.user;
		if (!user) {
			router.replace("/(auth)/login" as never);
			return;
		}

		const [userRes, accountRes] = await Promise.all([
			supabase
				.from("users")
				.select("username, theme_preference")
				.eq("user_id", user.id)
				.maybeSingle(),
			supabase
				.from("accounts")
				.select("account_name, account_number, bank_name, balance")
				.eq("user_id", user.id)
				.order("account_id", { ascending: true })
				.limit(1)
				.maybeSingle(),
		]);

		if (userRes.error || accountRes.error) {
			setErrorMessage("Could not load your account. Please try again.");
			setLoading(false);
			return;
		}

		// Signed up but never linked a bank: finish that step first
		if (!accountRes.data) {
			router.replace("/(auth)/link-bank" as never);
			return;
		}
		// Apply the theme the user saved (device / light / dark)
		const savedTheme = userRes.data?.theme_preference;
		setColorScheme(
			savedTheme === "light" || savedTheme === "dark"
				? savedTheme
				: "system",
		);
		setProfile({
			username: userRes.data?.username ?? "",
			accountName: accountRes.data.account_name ?? "",
			bankName: accountRes.data.bank_name,
			accountNumber: accountRes.data.account_number,
			balance: Number(accountRes.data.balance),
		});
		setLoading(false);
	}, [router]);

	useEffect(() => {
		load();
	}, [load]);

	if (loading) return <HomeSkeleton />;

	if (errorMessage || !profile) {
		return (
			<Screen bottom={42}>
				<Logo width={150} height={70} />
				<Text className="mt-8 font-outfit text-[14px] text-red-500">
					{errorMessage ||
						"Could not load your account. Please try again."}
				</Text>
				<Btn label="Try again" onPress={load} className="mt-4" />
			</Screen>
		);
	}

	return (
		<Screen bottom={42} footer={<BottomNav active="home" />}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				{/* Logo on the left, "?" help button on the right */}
				<View className="flex-row items-center justify-between">
					<Logo width={150} height={70} />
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

				<Text
					numberOfLines={1}
					adjustsFontSizeToFit
					className="mt-[26px] font-outfit-b text-[36px] leading-[44px] text-ink dark:text-ink-d"
				>
					Good Day, {formatDisplayName(profile.username)}!
				</Text>

				<View className="mt-[18px] h-[170px] rounded-[28px] bg-card px-[26px] pt-6 dark:border dark:border-edge-d dark:bg-card-d">
					<View className="flex-row items-center justify-between">
						<Text className="font-outfit text-[14px] leading-[18px] text-card-label">
							Available balance
						</Text>
						<Pressable
							onPress={() => setShow(!show)}
							hitSlop={10}
							accessibilityRole="button"
							accessibilityLabel={
								show ? "Hide balance" : "Show balance"
							}
						>
							<MaterialCommunityIcons
								name={show ? "eye-outline" : "eye-off-outline"}
								size={22}
								color="#FFFFFF"
							/>
						</Pressable>
					</View>
					<View className="flex-row items-center justify-between">
						<Text className="font-outfit-b text-[30px] leading-[36px] text-white">
							{show ? formatNaira(profile.balance) : "₦ ••••••"}
						</Text>
					</View>
					<Text
						numberOfLines={1}
						className="mt-[25px] font-outfit-sb text-[16px] leading-[22px] text-white"
					>
						{profile.accountName || profile.username}
					</Text>
					<Text className="mt-1 font-outfit-md text-[15px] leading-[18px] text-card-label dark:text-primary-d">
						{profile.bankName} · {profile.accountNumber}
					</Text>
				</View>

				<Text className="mt-[38px] font-outfit-md text-[16px] leading-[18px] text-ink dark:text-ink-d">
					Quick actions
				</Text>
				<View className="mt-2 flex-row gap-4">
					<Quick
						icon="bank-transfer"
						label="Money Transfer"
						onPress={() => router.push("/send-money" as never)}
					/>
					<Quick
						icon="history"
						label="Transaction History"
						onPress={() => router.push("/transactions")}
					/>
				</View>

				<View className="flex-1" />
				<HoldToSpeak className="mb-2" />
			</ScrollView>
			<HelpSheet
				visible={help}
				onClose={() => setHelp(false)}
				title="How to use your home page"
				steps={HELP_STEPS}
			/>
		</Screen>
	);
}