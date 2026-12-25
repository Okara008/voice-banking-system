import { Pressable, ScrollView, Text } from 'react-native';
import { Link } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { Screen } from '../components/ui';

const ROUTES = [
  ['Login', '/(auth)/login'],
  ['gitSign up', '/(auth)/signup'],
  ['Home', '/home'],
  ['Profile & settings', '/account'],
  ['Login loading', '/loading-login'],
  ['Home loading', '/loading-home'],
  ['Profile loading', '/loading-account'],
];

export default function Dev() {
  const { colorScheme, toggleColorScheme } = useColorScheme();
  return (
    <Screen>
      <ScrollView className="mt-6">
        <Pressable onPress={toggleColorScheme} className="mb-4 rounded-2xl bg-primary p-4 dark:bg-primary-d">
          <Text className="font-outfit-md text-[16px] text-white dark:text-on-primary-d">
            Mode: {colorScheme} (tap to switch)
          </Text>
        </Pressable>
        {ROUTES.map(([t, href]) => (
          <Link key={href} href={href as never} asChild>
            <Pressable className="mb-2.5 h-14 justify-center rounded-2xl border-2 border-line bg-surface px-4 dark:border-line-d dark:bg-surface-d">
              <Text className="font-outfit-md text-[16px] text-ink dark:text-ink-d">{t}</Text>
            </Pressable>
          </Link>
        ))}
      </ScrollView>
    </Screen>
  );
}