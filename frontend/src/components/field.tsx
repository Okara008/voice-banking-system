import { Text, TextInput, TextInputProps, View } from 'react-native';
import { usePalette } from './ui';

export function Field({ label, className = '', ...rest }: TextInputProps & { label: string }) {
  const p = usePalette();
  return (
    <View className={`mt-5 ${className}`}>
      <Text className="mb-2.5 font-outfit-md text-[15px] text-ink dark:text-ink-d">{label}</Text>
      <TextInput
        placeholderTextColor={p.placeholder}
        className="h-[60px] rounded-2xl border-2 border-line bg-surface px-4 font-outfit text-[16px] text-ink dark:border-line-d dark:bg-surface-d dark:text-ink-d"
        {...rest}
      />
    </View>
  );
}