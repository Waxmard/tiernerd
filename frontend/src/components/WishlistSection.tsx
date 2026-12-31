import type React from 'react';
import { useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, EMOJI_SLIDE, Emoji } from '../design-system/components';
import { useThemeColors } from '../providers/ThemeProvider';
import type { Wish } from '../services/itemsService';
import { EmojiPickerModal } from './EmojiPicker';
import { LoadErrorCard } from './ImmersiveBoard';
import { ItemRowEmoji } from './ListDetailItemRow';
import type { Wishlist } from './useWishlist';

export const WishlistSection: React.FC<{
  wishlist: Wishlist;
  listTitle: string;
  disabled: boolean;
  onAdd: () => void;
}> = ({ wishlist, listTitle, disabled, onAdd }) => {
  const colors = useThemeColors();
  const [iconWish, setIconWish] = useState<Wish | null>(null);
  const pickIcon = (icon: string | null) => {
    if (iconWish) void wishlist.setWishIcon(iconWish, icon);
    setIconWish(null);
  };

  if (wishlist.wishes.length === 0 && wishlist.status === 'loading')
    return (
      <View className="items-center justify-center px-6 py-16">
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    );

  if (wishlist.wishes.length === 0 && wishlist.status === 'loaded')
    return (
      <TouchableOpacity
        className="mt-4 w-full items-center gap-2 border-2 border-dashed border-card-ink-muted rounded-2xl bg-card-muted px-4 py-8 dark:border-card-ink-muted-dark dark:bg-card-muted-dark"
        accessibilityRole="button"
        accessibilityLabel="Your wishlist is empty. Add something to try later."
        disabled={disabled}
        onPress={onAdd}
        activeOpacity={0.7}
      >
        <Emoji symbol="🔖" size={56} dimmed={disabled} />
        <View className="items-center gap-1">
          <Text className="text-title-medium font-semibold text-center text-card-ink dark:text-card-ink-dark">
            Your wishlist is empty
          </Text>
          <Text className="text-body-medium text-center text-card-ink-muted dark:text-card-ink-muted-dark">
            Add something to try later.
          </Text>
        </View>
      </TouchableOpacity>
    );

  return (
    <View>
      {wishlist.status === 'failed' ? (
        <View className="mb-3">
          <LoadErrorCard
            title="Couldn't load your wishlist"
            onRetry={() => void wishlist.reload()}
          />
        </View>
      ) : null}
      {wishlist.wishes.map((wish) => (
        <View
          key={wish.wish_id}
          className="flex-row items-center pl-4 pr-1 py-3 mb-2 min-h-16 rounded-2xl bg-card dark:bg-card-dark"
        >
          <ItemRowEmoji
            icon={wish.icon}
            name={wish.name}
            disabled={disabled}
            onPress={() => setIconWish(wish)}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${wish.name}, on your wishlist`}
            accessibilityHint="Opens details"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => wishlist.select(wish)}
            activeOpacity={0.7}
            className="flex-1 min-w-0 flex-row items-center"
          >
            <Animated.View
              layout={EMOJI_SLIDE}
              style={{ flex: 1, minWidth: 0 }}
            >
              <Text
                numberOfLines={2}
                className="text-title-medium font-semibold text-card-ink dark:text-card-ink-dark"
              >
                {wish.name}
              </Text>
              {wish.description ? (
                <Text
                  numberOfLines={2}
                  className="mt-0.5 text-prose-medium text-card-ink-muted dark:text-card-ink-muted-dark"
                >
                  {wish.description}
                </Text>
              ) : null}
            </Animated.View>
          </TouchableOpacity>
          <Button
            title="Remove"
            variant="text"
            textClassName="text-card-accent dark:text-card-accent-dark"
            disabled={disabled}
            accessibilityLabel={`Remove ${wish.name} from wishlist`}
            onPress={() => void wishlist.removeWish(wish)}
          />
        </View>
      ))}
      <EmojiPickerModal
        visible={iconWish !== null}
        value={iconWish?.icon ?? null}
        onSelect={pickIcon}
        suggestFor={
          iconWish
            ? {
                name: iconWish.name,
                kind: 'item',
                description: iconWish.description,
                listTitle,
              }
            : undefined
        }
        onRemove={() => pickIcon(null)}
        onClose={() => setIconWish(null)}
      />
    </View>
  );
};
