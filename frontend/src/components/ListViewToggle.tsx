import type React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ListView } from '../services/listsCache';

const TABS: { view: ListView; label: string }[] = [
  { view: 'ranked', label: 'Ranked' },
  { view: 'wishlist', label: 'Wishlist' },
];

export const ListViewToggle: React.FC<{
  value: ListView;
  rankedCount: number;
  wishCount: number;
  onChange: (view: ListView) => void;
}> = ({ value, rankedCount, wishCount, onChange }) => (
  <View
    accessibilityRole="tablist"
    className="flex-row mb-3 p-1 rounded-full bg-card dark:bg-card-dark"
  >
    {TABS.map(({ view, label }) => {
      const selected = view === value;
      const count = view === 'ranked' ? rankedCount : wishCount;
      return (
        <Pressable
          key={view}
          accessibilityRole="tab"
          accessibilityState={{ selected }}
          accessibilityLabel={`${label}, ${count} ${count === 1 ? 'item' : 'items'}`}
          onPress={() => onChange(view)}
          className={`flex-1 min-h-11 items-center justify-center rounded-full${
            selected ? ' bg-accent dark:bg-accent-dark' : ''
          }`}
        >
          <Text
            className={`text-body-medium font-semibold ${
              selected
                ? 'text-on-accent dark:text-on-accent-dark'
                : 'text-card-ink-muted dark:text-card-ink-muted-dark'
            }`}
          >
            {label} · {count}
          </Text>
        </Pressable>
      );
    })}
  </View>
);
