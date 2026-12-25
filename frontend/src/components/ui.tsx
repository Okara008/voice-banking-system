import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useColorScheme } from "nativewind";
import { ReactNode } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

export type IconName = React.ComponentProps<
	typeof MaterialCommunityIcons
>["name"];

// TODO: replace with your exact logo filenames (paths left as you have them)
const LOGO_LIGHT = require("../../assets/logo/light_mode_voice.png");
const LOGO_DARK = require("../../assets/logo/dark_mode_voice.png");

export const useDark = () => useColorScheme().colorScheme === "dark";

export function usePalette() {
	const d = useDark();
	return {
		dark: d,
		ink: d ? "#FFFFFF" : "#17210F",
		primary: d ? "#9BCB3C" : "#548208",
		onPrimary: d ? "#17210F" : "#FFFFFF",
		inactive: d ? "#9AA38F" : "#6A6A6A",
		placeholder: d ? "#8A9580" : "#6B7280",
		cardLabel: "#C9DDA0",
	};
}

export function Screen({
	children,
	footer,
	bottom = 32,
}: {
	children: ReactNode;
	footer?: ReactNode;
	bottom?: number;
}) {
	const insets = useSafeAreaInsets();
	return (
		<View className="flex-1 overflow-hidden bg-bg dark:bg-bg-d">
			<View
				pointerEvents="none"
				className="absolute -right-[60px] -top-[60px] h-[220px] w-[220px] rounded-full bg-circle dark:bg-circle-d"
			/>
			<SafeAreaView
				edges={["top"]}
				className="flex-1 px-[22px]"
				style={{
					paddingBottom: footer
						? bottom
						: Math.max(bottom, insets.bottom),
				}}
			>
				{children}
			</SafeAreaView>
			{footer}
		</View>
	);
}

export function Logo({
	width = 165,
	height = 40,
}: { width?: number; height?: number } = {}) {
	const dark = useDark();
	return (
		<Image
			source={dark ? LOGO_DARK : LOGO_LIGHT}
			resizeMode="contain"
			className="mt-2 self-start"
			style={{ width, height }}
		/>
	);
}

export function CircleBtn({
	icon,
	onPress,
}: {
	icon: IconName;
	onPress?: () => void;
}) {
	const p = usePalette();
	return (
		<Pressable
			onPress={onPress}
			className="h-11 w-11 items-center justify-center rounded-full border-2 border-line bg-surface active:opacity-80 dark:border-line-d dark:bg-surface-d"
		>
			<MaterialCommunityIcons name={icon} size={24} color={p.ink} />
		</Pressable>
	);
}

export function Header({
	title,
	onBack,
	onHelp,
}: {
	title: string;
	onBack?: () => void;
	onHelp?: () => void;
}) {
	return (
		<View className="mt-2 flex-row items-center">
			<CircleBtn icon="chevron-left" onPress={onBack} />
			<Text className="ml-3.5 flex-1 font-outfit-b text-[22px] leading-[26px] text-ink dark:text-ink-d">
				{title}
			</Text>
			<CircleBtn icon="help-circle-outline" onPress={onHelp} />
		</View>
	);
}

const V = {
	pill: {
		box: "h-14 rounded-full bg-primary dark:bg-primary-d",
		text: "text-white dark:text-on-primary-d",
	},
	speak: {
		box: "h-[72px] rounded-[24px] bg-card dark:bg-primary-d",
		text: "text-white dark:text-on-primary-d",
	},
	outline: {
		box: "h-14 rounded-[24px] border-2 border-line bg-surface dark:border-edge-d dark:bg-transparent",
		text: "text-ink dark:text-primary-d",
	},
	outlinePill: {
		box: "h-14 rounded-full border-2 border-line bg-surface dark:border-edge-d dark:bg-transparent",
		text: "text-ink dark:text-primary-d",
	},
	auth: {
		box: "h-14 rounded-[16px] bg-primary dark:bg-primary-d",
		text: "text-white dark:text-on-primary-d",
	},
	outlineAuth: {
		box: "h-14 rounded-[16px] border-2 border-line bg-surface dark:border-edge-d dark:bg-transparent",
		text: "text-ink dark:text-primary-d",
	},
};

export function Btn({
	label,
	icon,
	variant = "pill",
	onPress,
	onPressIn,
	onPressOut,
	loading = false,
	className = "",
	iconSize = 20,
	labelClassName = "",
}: {
	label: string;
	icon?: IconName;
	variant?: keyof typeof V;
	onPress?: () => void;
	onPressIn?: () => void;
	onPressOut?: () => void;
	loading?: boolean;
	className?: string;
	iconSize?: number;
	labelClassName?: string;
}) {
	const dark = useDark();
	const v = V[variant];
	const outlined =
		variant === "outline" ||
		variant === "outlinePill" ||
		variant === "outlineAuth";
	const iconColor = outlined
		? dark
			? "#9BCB3C"
			: "#17210F"
		: dark
			? "#17210F"
			: "#FFFFFF";
	const glow =
		dark && variant === "speak"
			? {
					shadowColor: "#9BCB3C",
					shadowOpacity: 0.5,
					shadowRadius: 18,
					shadowOffset: { width: 0, height: 0 },
					elevation: 10,
				}
			: undefined;
	return (
		<Pressable
			onPress={onPress}
			onPressIn={onPressIn}
			onPressOut={onPressOut}
			disabled={loading}
			accessibilityState={{ busy: loading, disabled: loading }}
			style={glow}
			className={`flex-row items-center justify-center active:opacity-80 ${v.box} ${className}`}
		>
			{loading ? (
				<ActivityIndicator
					size="small"
					color={iconColor}
					style={{ marginRight: 10 }}
				/>
			) : icon ? (
				<MaterialCommunityIcons
					name={icon}
					size={iconSize}
					color={iconColor}
					style={{ marginRight: 10 }}
				/>
			) : null}
			<Text className={`font-outfit-md text-[17px] ${v.text} ${labelClassName}`}>
				{label}
			</Text>
		</Pressable>
	);
}

export function Chip({
	label,
	active,
	onPress,
	disabled = false,
	badge,
}: {
	label: string;
	active?: boolean;
	onPress?: () => void;
	disabled?: boolean;
	badge?: string;
}) {
	return (
		<Pressable
			disabled={disabled}
			accessibilityRole="button"
			accessibilityState={{ disabled, selected: active }}
			onPress={onPress}
			className={`relative h-12 flex-none px-5 items-center justify-center rounded-full border-2 ${
				active
					? "border-primary bg-primary dark:border-primary-d dark:bg-primary-d"
					: "border-line bg-surface dark:border-line-d dark:bg-transparent"
			}`}
		>
			<Text
				numberOfLines={1}
				ellipsizeMode="clip"
				className={`font-outfit-md text-[16px] ${
					active
						? "text-white dark:text-on-primary-d"
						: disabled
							? "text-muted dark:text-muted-d"
							: "text-ink dark:text-ink-d"
				}`}
			>
				{label}
			</Text>
			{badge && (
				<Text numberOfLines={1} style={{ minWidth: 58, textAlign: "center" }} className="absolute -top-2 right-1 rounded-full bg-bg px-1 font-outfit-md text-[7px] leading-[11px] text-muted dark:bg-bg-d dark:text-muted-d">
					{badge}
				</Text>
			)}
		</Pressable>
	);
}

export function Toggle({ on, onPress }: { on: boolean; onPress?: () => void }) {
	return (
		<Pressable
			onPress={onPress}
			className={`h-[30px] w-[52px] justify-center rounded-full px-[3px] ${
				on
					? "bg-primary dark:bg-primary-d"
					: "bg-[#B9C4AA] dark:bg-edge-d"
			}`}
		>
			<View
				className={`h-6 w-6 rounded-full bg-white dark:bg-on-primary-d ${on ? "self-end" : "self-start"}`}
			/>
		</Pressable>
	);
}

export function InfoRow({ label, value }: { label: string; value: string }) {
	return (
		<View className="h-8 flex-row items-center justify-between">
			<Text className="font-outfit text-[14px] text-card-label">
				{label}
			</Text>
			<Text className="font-outfit-b text-[16px] text-white">
				{value}
			</Text>
		</View>
	);
}
