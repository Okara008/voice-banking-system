import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { BottomNav } from "./BottomNav";
import { Screen } from "./ui";

const T = {
	base: "bg-sk-base dark:bg-sk-base-d",
	card: "bg-sk-card dark:bg-sk-card-d",
	deep: "bg-sk-deep dark:bg-sk-deep-d",
	inner: "bg-sk-inner dark:bg-sk-inner-d",
};
type Tone = keyof typeof T;

function Sk({
	tone = "base",
	className = "",
}: {
	tone?: Tone;
	className?: string;
}) {
	return <View className={`${T[tone]} ${className}`} />;
}

function LogoRow({ tone }: { tone: Tone }) {
	return (
		<View className="mt-2 flex-row items-center">
			<Sk tone={tone} className="h-[52px] w-[215px] rounded-xl" />
		</View>
	);
}

/* ---------- Login loading ---------- */
export function LoginSkeleton() {
	return (
		<Screen bottom={32}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<View className="flex-1 animate-pulse">
					<LogoRow tone="card" />
					<Sk
						tone="card"
						className="mt-[46px] h-[34px] w-[260px] rounded-xl"
					/>
					<Sk
						tone="card"
						className="mt-[30px] h-3.5 w-[70px] rounded-full"
					/>
					<View className="mt-[13px] flex-row gap-3">
						{[0, 1, 2].map((i) => (
							<Sk
								key={i}
								tone="card"
								className="h-12 flex-1 rounded-full"
							/>
						))}
					</View>
					<Sk
						tone="card"
						className="mt-[26px] h-3.5 w-[120px] rounded-full"
					/>
					<View
						className={`mt-3 h-[60px] justify-center rounded-2xl px-4 ${T.card}`}
					>
						<View className="h-3 w-[160px] rounded-full bg-[#DADADA] dark:bg-transparent" />
					</View>
					<View className="flex-1" />
					<Sk tone="card" className="h-[72px] rounded-[24px]" />
					<Sk tone="card" className="mt-3 h-14 rounded-[24px]" />
				</View>
			</ScrollView>
		</Screen>
	);
}

/* ---------- Home loading ---------- */
export function HomeSkeleton() {
	const footer = (
		<View className="h-20 flex-row items-start justify-between rounded-t-3xl bg-nav px-[22px] pt-3.5 dark:bg-nav-d">
			{[0, 1, 2, 3, 4].map((i) => (
				<Sk key={i} tone="card" className="h-6 w-6 rounded-md" />
			))}
		</View>
	);
	return (
		<Screen bottom={42} footer={footer}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<View className="flex-1 animate-pulse">
					<LogoRow tone="base" />
					<Sk
						tone="base"
						className="mt-[30px] h-[34px] w-[200px] rounded-xl"
					/>
					<View
						className={`mt-6 h-[170px] rounded-[28px] px-6 pt-6 ${T.card}`}
					>
						<View className="h-3.5 w-[110px] rounded-full bg-sk-deep dark:bg-sk-card-d" />
						<Sk
							tone="deep"
							className="mt-2.5 h-[34px] w-[200px] rounded-lg"
						/>
						<View className="mt-[30px] h-4 w-[110px] rounded-full bg-sk-deep dark:bg-sk-card-d" />
						<View className="mt-2 h-3.5 w-[140px] rounded-full bg-sk-deep dark:bg-sk-card-d" />
					</View>
					<Sk
						tone="base"
						className="mt-[38px] h-3.5 w-[110px] rounded-full"
					/>
					<View className="mt-3 flex-row gap-4">
						{[0, 1].map((i) => (
							<View
								key={i}
								className={`h-[110px] flex-1 rounded-3xl px-4 pt-5 ${T.base}`}
							>
								<Sk
									tone="inner"
									className="h-7 w-7 rounded-lg"
								/>
								<Sk
									tone="inner"
									className="mt-[30px] h-3.5 w-[100px] rounded-full"
								/>
							</View>
						))}
					</View>
					<View className="flex-1" />
					<Sk tone="base" className="h-[72px] rounded-[24px]" />
				</View>
			</ScrollView>
		</Screen>
	);
}

/* ---------- Profile & settings loading ---------- */
function SRow({ l, r }: { l: number; r?: "bar" | "block" }) {
	return (
		<View
			className={`mt-2.5 h-14 flex-row items-center justify-between rounded-2xl px-[18px] ${T.card}`}
		>
			<Sk tone="deep" className="h-5 rounded-md" />
			{r === "bar" && (
				<Sk tone="deep" className="h-5 w-[50px] rounded-md" />
			)}
			{r === "block" && (
				<Sk tone="deep" className="h-7 w-12 rounded-lg" />
			)}
		</View>
	);
}

export function AccountSkeleton() {
	// widths are applied through style so each row can differ
	const rows: { l: number; r?: "bar" | "block" }[] = [
		{ l: 111, r: undefined },
		{ l: 100, r: undefined },
	];
	const info = [
		[60, 86],
		[102, 87],
		[90, 121],
		[87, 127],
	];
	return (
		<Screen bottom={0} footer={<BottomNav active="profile" />}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1, paddingBottom: 16 }}
			>
				<View className="flex-1 animate-pulse">
					<View className="mt-2 flex-row items-center">
						<Sk tone="card" className="h-11 w-11 rounded-full" />
						<Sk
							tone="deep"
							className="mx-3.5 h-[50px] flex-1 rounded-lg"
						/>
						<Sk tone="card" className="h-11 w-11 rounded-full" />
					</View>

					<View
						className={`mt-4 h-[155px] rounded-[28px] px-5 pt-5 ${T.card}`}
					>
						{info.map(([a, b], i) => (
							<View
								key={i}
								className={`h-5 flex-row justify-between ${i ? "mt-3" : ""}`}
							>
								<Sk tone="deep" className="h-5 rounded-md" />
								<View
									style={{ width: a }}
									className={`h-5 rounded-md ${T.deep}`}
								/>
								<View
									style={{ width: b }}
									className={`h-5 rounded-md ${T.deep}`}
								/>
							</View>
						))}
					</View>

					<View
						className={`mt-[13px] h-14 flex-row items-center justify-between rounded-2xl px-[18px] ${T.card}`}
					>
						<Sk tone="deep" className="h-5 w-[71px] rounded-md" />
						<Sk tone="deep" className="h-5 w-[50px] rounded-md" />
					</View>
					<Sk tone="deep" className="mt-3 h-5 rounded-md" />
					<View className="mt-2.5 flex-row gap-2">
						{[0, 1, 2].map((i) => (
							<Sk
								key={i}
								tone="card"
								className="h-[52px] flex-1 rounded-full"
							/>
						))}
					</View>
					<Sk tone="deep" className="mt-3 h-5 rounded-md" />

					{[
						{ w: 25, block: true },
						{ w: 80, block: true },
					].map((r, i) => (
						<View
							key={i}
							className={`mt-2.5 h-14 flex-row items-center justify-between rounded-2xl px-[18px] ${T.card}`}
						>
							<View
								style={{ width: r.w }}
								className={`h-5 rounded-md ${T.deep}`}
							/>
							<Sk tone="deep" className="h-7 w-12 rounded-lg" />
						</View>
					))}
					<Sk tone="deep" className="mt-3 h-5 rounded-md" />
					{rows.map((r, i) => (
						<View
							key={i}
							className={`mt-2.5 h-14 justify-center rounded-2xl px-[18px] ${T.card}`}
						>
							<View
								style={{ width: r.l }}
								className={`h-5 rounded-md ${T.deep}`}
							/>
						</View>
					))}

					<View className="absolute bottom-0 left-0 right-0 flex-row gap-4">
						<Sk tone="card" className="h-16 flex-1 rounded-full" />
						<Sk tone="card" className="h-16 w-16 rounded-full" />
					</View>
				</View>
			</ScrollView>
		</Screen>
	);
}

/* =====================================================================
   Added skeletons: Transactions, Transfer, Select recipient,
   Confirm transfer, Help & support and the three Sign Up steps.
   ===================================================================== */

/* ---------- Pieces shared by the skeletons below ---------- */

// Same screen + scroll + pulse wrapper the skeletons above use
function Shell({
	bottom,
	footer,
	children,
}: {
	bottom: number;
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<Screen bottom={bottom} footer={footer}>
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{ flexGrow: 1 }}
			>
				<View className="flex-1 animate-pulse">{children}</View>
			</ScrollView>
		</Screen>
	);
}

// Back button, title and help button. The title bar width changes per screen.
function HeaderSk({ titleWidth }: { titleWidth: number }) {
	return (
		<View className="mt-2 flex-row items-center">
			<Sk tone="card" className="h-11 w-11 rounded-full" />
			<View
				style={{ width: titleWidth }}
				className={`ml-3.5 h-[30px] rounded-lg ${T.deep}`}
			/>
			<View className="flex-1" />
			<Sk tone="card" className="h-11 w-11 rounded-full" />
		</View>
	);
}

// Bottom navigation: an icon square with a label bar under it
const NAV_LABEL_WIDTHS = [44, 69, 45, 49, 44];
function NavSk() {
	return (
		<View className="h-20 flex-row items-start justify-between rounded-t-3xl bg-nav px-[17px] pt-[21px] dark:bg-nav-d">
			{NAV_LABEL_WIDTHS.map((w, i) => (
				<View key={i} className="items-center">
					<Sk tone="card" className="h-6 w-6 rounded-md" />
					<View
						style={{ width: w }}
						className={`mt-[5px] h-2.5 rounded-full ${T.deep}`}
					/>
				</View>
			))}
		</View>
	);
}

// A short label bar followed by an input box
function FieldSk({
	labelWidth,
	className = "mt-5",
}: {
	labelWidth: number;
	className?: string;
}) {
	return (
		<View className={className}>
			<View
				style={{ width: labelWidth }}
				className={`h-5 rounded-md ${T.deep}`}
			/>
			<Sk tone="card" className="mt-[11px] h-[60px] rounded-2xl" />
		</View>
	);
}

// Six PIN boxes
function PinRowSk({ className = "mt-2.5" }: { className?: string }) {
	return (
		<View className={`flex-row gap-2.5 ${className}`}>
			{[0, 1, 2, 3, 4, 5].map((i) => (
				<Sk key={i} tone="card" className="h-14 flex-1 rounded-xl" />
			))}
		</View>
	);
}

// The three stacked bars used in the info cards (Transfer / Select recipient)
function CardBarsSk() {
	return (
		<>
			<Sk tone="deep" className="h-4 rounded-md" />
			<Sk tone="deep" className="mt-1.5 h-[26px] rounded-md" />
			<Sk tone="deep" className="mt-1.5 h-[22px] rounded-md" />
		</>
	);
}

/* ---------- Transaction history loading ---------- */
const TX_TEXT_WIDTHS = [174, 174, 183, 174, 174];
const TX_BADGE_WIDTHS = [61, 61, 53, 61, 61];

export function TransactionsSkeleton() {
	return (
		<Shell bottom={42} footer={<NavSk />}>
			<HeaderSk titleWidth={212} />
			<View className="mt-4 flex-row gap-3">
				{[0, 1, 2].map((i) => (
					<Sk key={i} tone="card" className="h-11 flex-1 rounded-full" />
				))}
			</View>
			<View className="mt-4">
				{TX_TEXT_WIDTHS.map((w, i) => (
					<View
						key={i}
						className={`mb-2.5 h-[78px] flex-row items-center rounded-2xl px-[19px] ${T.card}`}
					>
						<Sk tone="deep" className="h-11 w-11 rounded-full" />
						<View className="ml-3.5 flex-1">
							<View
								style={{ width: w }}
								className={`h-5 rounded-md ${T.deep}`}
							/>
							<View
								style={{ width: w }}
								className={`mt-1 h-4 rounded-md ${T.deep}`}
							/>
						</View>
						<View
							style={{ width: TX_BADGE_WIDTHS[i] }}
							className={`h-[26px] rounded-lg ${T.deep}`}
						/>
					</View>
				))}
			</View>
			<View className="flex-1" />
			<Sk tone="card" className="mt-5 h-[72px] rounded-[22px]" />
		</Shell>
	);
}

/* ---------- Transfer loading ---------- */
export function TransferSkeleton() {
	return (
		<Shell bottom={42} footer={<NavSk />}>
			<HeaderSk titleWidth={212} />
			<View className={`mt-6 rounded-[24px] px-5 py-5 ${T.card}`}>
				<CardBarsSk />
			</View>
			<FieldSk labelWidth={100} />
			<FieldSk labelWidth={100} />
			<Sk tone="deep" className="mt-6 h-6 w-[110px] self-center rounded-md" />
			<Sk tone="card" className="mt-5 h-14 rounded-full" />
			<View className="flex-1" />
			<Sk tone="card" className="h-[72px] rounded-[24px]" />
		</Shell>
	);
}

/* ---------- Select recipient loading ---------- */
export function SelectRecipientSkeleton() {
	return (
		<Shell bottom={42} footer={<NavSk />}>
			<HeaderSk titleWidth={172} />
			<FieldSk labelWidth={184} className="mt-6" />
			<FieldSk labelWidth={115} />
			<Sk tone="card" className="mt-6 h-14 rounded-full" />
			<View className={`mt-5 rounded-[24px] px-5 py-5 ${T.card}`}>
				<CardBarsSk />
				<Sk tone="deep" className="mt-[18px] h-[52px] rounded-full" />
			</View>
			<View className="flex-1" />
			<Sk tone="card" className="h-[72px] rounded-[24px]" />
		</Shell>
	);
}

/* ---------- Confirm transfer loading ---------- */
const CONFIRM_ROWS = [
	[58, 88],
	[102, 87],
	[32, 86],
	[50, 87],
	[72, 127],
	[76, 53],
];

export function ConfirmTransferSkeleton() {
	return (
		<Shell bottom={88}>
			<HeaderSk titleWidth={187} />
			<View className={`mt-5 rounded-[24px] px-5 py-5 ${T.card}`}>
				{CONFIRM_ROWS.map(([a, b], i) => (
					<View
						key={i}
						className={`h-5 flex-row justify-between ${i ? "mt-3" : ""}`}
					>
						<View
							style={{ width: a }}
							className={`h-5 rounded-md ${T.deep}`}
						/>
						<View
							style={{ width: b }}
							className={`h-5 rounded-md ${T.deep}`}
						/>
					</View>
				))}
				<Sk tone="deep" className="mt-3 h-px" />
				<View className="mt-[13px] h-[26px] flex-row justify-between">
					<View
						style={{ width: 116 }}
						className={`h-[26px] rounded-md ${T.deep}`}
					/>
					<View
						style={{ width: 103 }}
						className={`h-[26px] rounded-md ${T.deep}`}
					/>
				</View>
			</View>
			<View
				style={{ width: 188 }}
				className={`mt-5 h-5 rounded-md ${T.deep}`}
			/>
			<PinRowSk />
			<View className="mt-5 flex-row gap-3">
				{[0, 1].map((i) => (
					<Sk key={i} tone="card" className="h-14 flex-1 rounded-full" />
				))}
			</View>
			<Sk tone="card" className="mt-5 h-14 rounded-full" />
			<View className="flex-1" />
			<Sk tone="deep" className="h-[18px] rounded-md" />
		</Shell>
	);
}

/* ---------- Help & support loading ---------- */
const HELP_CARD_BARS = [
	"h-[18px]",
	"mt-2.5 h-[26px]",
	"mt-2.5 h-[22px]",
	"mt-2.5 h-[22px]",
	"mt-2.5 h-[22px]",
];
const HELP_ROW_WIDTHS = [210, 255, 158];

export function HelpSkeleton() {
	return (
		<Shell bottom={40}>
			<HeaderSk titleWidth={165} />
			<View className={`mt-5 rounded-[28px] px-5 py-5 ${T.card}`}>
				{HELP_CARD_BARS.map((c, i) => (
					<Sk key={i} tone="deep" className={`${c} rounded-md`} />
				))}
				<Sk tone="deep" className="mt-[18px] h-12 rounded-full" />
			</View>
			<View
				style={{ width: 184 }}
				className={`mt-5 h-5 rounded-md ${T.deep}`}
			/>
			{HELP_ROW_WIDTHS.map((w, i) => (
				<View
					key={i}
					className={`mt-2.5 h-14 justify-center rounded-2xl px-[18px] ${T.card}`}
				>
					<View
						style={{ width: w }}
						className={`h-5 rounded-md ${T.deep}`}
					/>
				</View>
			))}
			<View className="mt-5 flex-row gap-3">
				{[0, 1].map((i) => (
					<Sk key={i} tone="card" className="h-14 flex-1 rounded-full" />
				))}
			</View>
			<View className="flex-1" />
			<Sk tone="card" className="h-[72px] rounded-[24px]" />
		</Shell>
	);
}

/* ---------- Recipient lookup loading ----------
   Small inline placeholder for the Send money page. It sits inside the
   "Recipient details" card, in the same spot (and at the same height) as the
   recipient result row, so nothing jumps when the real name appears. */
export function RecipientLookupSkeleton() {
	return (
		<View
			className={`mt-3 animate-pulse flex-row items-center rounded-2xl px-4 py-3 ${T.card}`}
		>
			<Sk tone="deep" className="h-[22px] w-[22px] rounded-full" />
			<View className="ml-3 flex-1">
				<View className="h-5 justify-center">
					<View
						style={{ width: 150 }}
						className={`h-3.5 rounded-md ${T.deep}`}
					/>
				</View>
				<View className="mt-0.5 h-[18px] justify-center">
					<View
						style={{ width: 90 }}
						className={`h-3 rounded-md ${T.deep}`}
					/>
				</View>
			</View>
		</View>
	);
}

/* ---------- Sign Up loading ---------- */

// Step 1: your details (username, email, phone, PIN)
export function SignupStep1Skeleton() {
	return (
		<Shell bottom={40}>
			<HeaderSk titleWidth={82} />
			<View
				style={{ width: 151 }}
				className={`mt-3 h-[19px] rounded-md ${T.deep}`}
			/>
			<FieldSk labelWidth={100} className="mt-4" />
			<FieldSk labelWidth={100} />
			<FieldSk labelWidth={104} />
			<View
				style={{ width: 165 }}
				className={`mt-5 h-5 rounded-md ${T.deep}`}
			/>
			<PinRowSk />
			<View className="flex-1" />
			<Sk tone="card" className="h-14 rounded-full" />
		</Shell>
	);
}

// Step 2: verify your email.
// The app no longer has this step (Sign Up is now 2 steps), so nothing uses
// this one. It is here in case the email step comes back.
export function SignupStep2Skeleton() {
	return (
		<Shell bottom={40}>
			<HeaderSk titleWidth={82} />
			<View
				style={{ width: 189 }}
				className={`mt-3 h-[19px] rounded-md ${T.deep}`}
			/>
			<Sk tone="deep" className="mt-4 h-[47px] rounded-xl" />
			<PinRowSk className="mt-5" />
			<View className="flex-1" />
			<Sk tone="card" className="h-14 rounded-full" />
		</Shell>
	);
}

// Link your bank (step 3 in the designs, step 2 of 2 in the app now)
export function SignupStep3Skeleton() {
	return (
		<Shell bottom={40}>
			<HeaderSk titleWidth={82} />
			<View
				style={{ width: 174 }}
				className={`mt-3 h-[19px] rounded-md ${T.deep}`}
			/>
			<FieldSk labelWidth={100} className="mt-4" />
			<FieldSk labelWidth={117} />
			<Sk tone="card" className="mt-5 h-14 rounded-full" />
			<View className={`mt-5 h-[94px] rounded-[24px] px-5 pt-5 ${T.card}`}>
				<View className="h-5 flex-row justify-between">
					<View
						style={{ width: 89 }}
						className={`h-5 rounded-md ${T.deep}`}
					/>
					<View
						style={{ width: 86 }}
						className={`h-5 rounded-md ${T.deep}`}
					/>
				</View>
				<View className="mt-3 h-5 flex-row justify-between">
					<View
						style={{ width: 32 }}
						className={`h-5 rounded-md ${T.deep}`}
					/>
					<View
						style={{ width: 86 }}
						className={`h-5 rounded-md ${T.deep}`}
					/>
				</View>
			</View>
			<View className="flex-1" />
			<Sk tone="card" className="h-14 rounded-full" />
		</Shell>
	);
}