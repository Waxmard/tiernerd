import type React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Button, Emoji, SectionLabel } from '../design-system/components';
import type { Wish } from '../services/itemsService';

interface WishlistSectionProps {
  wishes: Wish[];
  disabled: boolean;
  onRank: (wish: Wish) => void;
  onRemove: (wish: Wish) => void;
}

export const WishlistSection: React.FC<WishlistSectionProps> = ({
  wishes,
  disabled,
  onRank,
  onRemove,
}) => {
  if (wishes.length === 0) return null;
  return (
    <View className="mt-4">
      <SectionLabel emoji="🔖" label="Wishlist" className="mb-2 px-1" />
      {wishes.map((wish) => (
        <View
          key={wish.wish_id}
          className="flex-row items-center pl-4 pr-1 py-3 mb-2 min-h-16 rounded-2xl bg-card dark:bg-card-dark"
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`${wish.name}, on your wishlist`}
            accessibilityHint="Opens it to rank"
            accessibilityState={{ disabled }}
            disabled={disabled}
            onPress={() => onRank(wish)}
            activeOpacity={0.7}
            className="flex-1 min-w-0 flex-row items-center"
          >
            <View className="w-10 mr-3 items-center">
              <Emoji symbol={wish.icon ?? '🔖'} size={28} />
            </View>
            <View className="flex-1 min-w-0">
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
            </View>
          </TouchableOpacity>
          <Button
            title="Remove"
            variant="text"
            disabled={disabled}
            accessibilityLabel={`Remove ${wish.name} from wishlist`}
            onPress={() => onRemove(wish)}
          />
        </View>
      ))}
    </View>
  );
};
