import type React from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  EMOJI_SLIDE,
  Emoji,
  EmojiPop,
  useEmojiArrival,
} from '../design-system/components';
import { useTheme } from '../providers/ThemeProvider';
import type { Item } from '../services/itemsService';
import type { ListRankingMode } from '../services/listsService';
import {
  formatScore,
  rankMedal,
  splitScoreParts,
} from '../services/rankingEngine';

export const TABULAR_NUMS = { fontVariant: ['tabular-nums' as const] };

export interface ItemRankBadgeProps {
  rankingMode: ListRankingMode;
  rating: number;
  rank: number | null;
  size?: 'md' | 'lg';
  className?: string;
  onCard?: boolean;
}

export const ItemRankBadge: React.FC<ItemRankBadgeProps> = ({
  rankingMode,
  rating,
  rank,
  size = 'md',
  className,
  onCard = false,
}) => {
  const { colors } = useTheme();
  if (rankingMode === 'rank' && rank === null) {
    return null;
  }

  const tintClass = onCard
    ? 'bg-card-tint dark:bg-card-tint-dark'
    : 'bg-accent-tint dark:bg-accent-tint-dark';
  const primaryColor = onCard ? colors['card-ink'] : colors.ink;
  const secondaryColor = onCard
    ? colors['card-ink-muted']
    : colors['ink-muted'];
  const sizeClass =
    size === 'lg'
      ? 'min-w-[64px] h-12 px-3.5 rounded-2xl'
      : 'min-w-[52px] h-10 px-2.5 rounded-xl';
  const primaryTextClass =
    size === 'lg'
      ? 'font-display-bold text-[22px] leading-[28px]'
      : 'font-display-bold text-[18px] leading-[24px]';
  const secondaryTextClass =
    size === 'lg' ? 'text-[15px] font-semibold' : 'text-[13px] font-semibold';

  const scoreParts = rankingMode === 'score' ? splitScoreParts(rating) : null;

  return (
    <View
      className={[
        sizeClass,
        'items-center justify-center shrink-0',
        tintClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {scoreParts ? (
        <Text
          numberOfLines={1}
          style={[TABULAR_NUMS, { color: primaryColor }]}
          className={primaryTextClass}
        >
          {scoreParts.whole}
          {scoreParts.decimal ? (
            <Text
              style={[TABULAR_NUMS, { color: secondaryColor }]}
              className={secondaryTextClass}
            >
              {scoreParts.decimal}
            </Text>
          ) : null}
        </Text>
      ) : (
        <Text
          numberOfLines={1}
          style={[TABULAR_NUMS, { color: primaryColor }]}
          className={primaryTextClass}
        >
          <Text
            style={[TABULAR_NUMS, { color: secondaryColor }]}
            className={secondaryTextClass}
          >
            #
          </Text>
          {rank}
        </Text>
      )}
    </View>
  );
};

interface ListDetailItemRowProps {
  item: Item;
  rank: number | null;
  rankingMode: ListRankingMode;
  disabled: boolean;
  onPress: (item: Item) => void;
  onIconPress?: (item: Item) => void;
}

const ROW_CLASS =
  'flex-row items-center px-4 py-3 mb-2 min-h-16 rounded-2xl bg-card dark:bg-card-dark';

export const ItemRowEmoji: React.FC<{
  icon: string | null;
  name: string;
  disabled: boolean;
  onPress?: () => void;
}> = ({ icon, name, disabled, onPress }) => {
  const celebrateIcon = useEmojiArrival(Boolean(icon));
  if (!icon) return null;
  return (
    <EmojiPop
      celebrate={celebrateIcon}
      size={28}
      style={{ flexShrink: 0, marginRight: onPress ? 8 : 12 }}
    >
      {onPress ? (
        <Pressable
          className="w-11 min-h-11 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel={`Change emoji for ${name}`}
          accessibilityHint="Opens the emoji picker"
          disabled={disabled}
          onPress={onPress}
        >
          <Emoji symbol={icon} size={28} />
        </Pressable>
      ) : (
        <View className="w-10 items-center">
          <Emoji symbol={icon} size={28} />
        </View>
      )}
    </EmojiPop>
  );
};

export const ListDetailItemRow: React.FC<ListDetailItemRowProps> = ({
  item,
  rank,
  rankingMode,
  disabled,
  onPress,
  onIconPress,
}) => {
  const medal = rankMedal(rank);
  const accessibleDescription = [
    item.name,
    rank !== null ? `rank ${rank}` : null,
    rankingMode === 'score' ? `${formatScore(item.rating)} out of 10` : null,
    item.description || null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibleDescription}
      accessibilityHint="Opens the item"
      accessibilityState={{ disabled }}
      accessibilityActions={
        item.icon && onIconPress
          ? [{ name: 'changeIcon', label: 'Change emoji' }]
          : undefined
      }
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'changeIcon') onIconPress?.(item);
      }}
      disabled={disabled}
      onPress={() => onPress(item)}
      activeOpacity={0.7}
    >
      <View className={ROW_CLASS}>
        <ItemRowEmoji
          icon={item.icon}
          name={item.name}
          disabled={disabled}
          onPress={onIconPress ? () => onIconPress(item) : undefined}
        />
        <Animated.View layout={EMOJI_SLIDE} style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={2}
            className="text-title-medium font-semibold text-card-ink dark:text-card-ink-dark"
          >
            {item.name}
          </Text>
          {item.description ? (
            <Text
              numberOfLines={2}
              className="mt-0.5 text-prose-medium text-card-ink-muted dark:text-card-ink-muted-dark"
            >
              {item.description}
            </Text>
          ) : null}
        </Animated.View>
        <View className="ml-3 flex-row items-center gap-1 shrink-0">
          {medal ? <Emoji symbol={medal} size={22} /> : null}
          <ItemRankBadge
            rankingMode={rankingMode}
            rating={item.rating}
            rank={rank}
            onCard
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

export const ListItemEmptyState: React.FC<{
  onAdd: () => void;
  disabled?: boolean;
}> = ({ onAdd, disabled = false }) => {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Add your first item. Add an item, then compare to rank it."
      disabled={disabled}
      onPress={onAdd}
      activeOpacity={0.7}
      className="mt-4 w-full items-center gap-2 border-2 border-dashed border-card-ink-muted rounded-2xl bg-card-muted px-4 py-8 dark:border-card-ink-muted-dark dark:bg-card-muted-dark"
    >
      <Emoji symbol="🥇" size={56} dimmed={disabled} />
      <View className="items-center gap-1">
        <Text className="text-title-medium font-semibold text-center text-card-ink dark:text-card-ink-dark">
          Add your first item
        </Text>
        <Text className="text-body-medium text-center text-card-ink-muted dark:text-card-ink-muted-dark">
          Add an item, then compare to rank it.
        </Text>
      </View>
    </TouchableOpacity>
  );
};
