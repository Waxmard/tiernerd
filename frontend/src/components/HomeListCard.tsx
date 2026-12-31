import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';
import Sortable from 'react-native-sortables';
import { useThemeColors } from '../providers/ThemeProvider';
import { calendarDaysAgo } from '../services/listSort';
import type { ListSimple } from '../services/listsService';
import { ListIdentityBadge } from './ImmersiveBoard';

const formatDate = (date: Date) => {
  const age = calendarDaysAgo(date);
  if (age === 0) return 'today';
  if (age === 1) return 'yesterday';
  if (age < 7) return `${age} days ago`;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year:
      date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
};

const itemCountLabel = (count: number) =>
  `${count} ${count === 1 ? 'item' : 'items'}`;

export function HomeListCard({
  list,
  showHandle,
  showCreated,
  onOpen,
  onChangeIcon,
  onMove,
}: {
  list: ListSimple;
  showHandle: boolean;
  showCreated: boolean;
  onOpen: () => void;
  onChangeIcon: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const colors = useThemeColors();
  const titleLength = Array.from(list.title).length;
  const count = itemCountLabel(list.item_count);
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${list.title}, ${count}`}
      accessibilityHint="Open tier list"
      accessibilityActions={[
        { name: 'changeIcon', label: 'Change emoji' },
        ...(showHandle
          ? [
              { name: 'moveUp', label: 'Move up' },
              { name: 'moveDown', label: 'Move down' },
            ]
          : []),
      ]}
      onAccessibilityAction={(event) => {
        const action = event.nativeEvent.actionName;
        if (action === 'changeIcon') onChangeIcon();
        else if (action === 'moveUp') onMove(-1);
        else if (action === 'moveDown') onMove(1);
      }}
      onPress={onOpen}
      activeOpacity={0.7}
      className="w-full flex-row items-center gap-3 rounded-2xl border border-card-line bg-card p-4 dark:border-card-line-dark dark:bg-card-dark"
    >
      {list.icon ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Change emoji for ${list.title}`}
          accessibilityHint="Opens the emoji picker"
          hitSlop={6}
          onPress={onChangeIcon}
          style={({ pressed }) => (pressed ? { opacity: 0.7 } : undefined)}
        >
          <ListIdentityBadge icon={list.icon} />
        </Pressable>
      ) : null}
      <View className="flex-1 min-w-0 gap-1">
        <Text
          numberOfLines={2}
          className={`${
            titleLength <= 40 ? 'text-title-medium' : 'text-title-small'
          } font-semibold text-card-ink dark:text-card-ink-dark`}
        >
          {list.title}
        </Text>
        <View className="flex-row flex-wrap items-center gap-x-3">
          <Text className="text-body-small text-card-ink-muted dark:text-card-ink-muted-dark">
            {count}
          </Text>
          <Text className="text-body-small text-card-ink-muted dark:text-card-ink-muted-dark">
            {showCreated
              ? `Created ${formatDate(new Date(list.created_at))}`
              : `Modified ${formatDate(new Date(list.updated_at))}`}
          </Text>
        </View>
      </View>
      {showHandle ? (
        <Sortable.Handle>
          <View
            accessible
            accessibilityLabel={`Reorder ${list.title}`}
            accessibilityHint="Drag to move this list"
            className="w-11 h-11 items-center justify-center"
          >
            <Ionicons
              name="reorder-three"
              size={24}
              color={colors['card-ink-muted']}
              accessible={false}
            />
          </View>
        </Sortable.Handle>
      ) : (
        <Ionicons
          name="chevron-forward"
          size={20}
          color={colors['card-ink-muted']}
          accessible={false}
        />
      )}
    </TouchableOpacity>
  );
}
