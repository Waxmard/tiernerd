import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useThemeColors } from '../../providers/ThemeProvider';
import { Emoji } from './Emoji';

export function ChoiceSelector<T extends string>({
  label,
  choices,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  choices: { value: T; title: string; description: string; emoji: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const colors = useThemeColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      className="gap-3"
    >
      {choices.map((choice) => {
        const selected = value === choice.value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityLabel={`${choice.title}. ${choice.description}`}
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            onPress={() => onChange(choice.value)}
            style={({ pressed }) =>
              pressed && !disabled
                ? { transform: [{ scale: 0.98 }] }
                : undefined
            }
            className={[
              'flex-row min-h-11 items-center gap-3 border rounded-[10px] px-3 py-3',
              selected
                ? 'border-accent dark:border-accent-dark bg-accent-tint dark:bg-accent-tint-dark'
                : 'border-control dark:border-control-dark',
            ].join(' ')}
          >
            <Ionicons
              name={
                value === choice.value ? 'radio-button-on' : 'radio-button-off'
              }
              size={22}
              color={
                colors[
                  disabled
                    ? 'ink-disabled'
                    : value === choice.value
                      ? 'accent-text'
                      : 'ink-muted'
                ]
              }
              accessible={false}
            />
            <Emoji symbol={choice.emoji} size={20} dimmed={disabled} />
            <View className="flex-1 min-w-0">
              <Text className="text-body-medium font-semibold text-ink dark:text-ink-dark">
                {choice.title}
              </Text>
              <Text className="text-body-small text-ink-muted dark:text-ink-muted-dark">
                {choice.description}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
