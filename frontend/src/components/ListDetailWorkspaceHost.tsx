import type React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SheetModal } from '../design-system/components';
import { useThemeColors } from '../providers/ThemeProvider';
import type { Item, Wish } from '../services/itemsService';
import type { ListRankingMode } from '../services/listsService';
import { AddItemContent } from './AddItemContent';
import { ItemDetailContent } from './ItemDetailContent';
import type { ItemFormField, ItemWorkspace } from './itemWorkspaceTypes';
import { RankingContent, RankingResultContent } from './RankingContent';
import type { Wishlist } from './useWishlist';
import { WishDetailContent } from './WishDetailContent';

interface ListDetailWorkspaceHostProps {
  isScreenBusy: boolean;
  listTitle: string;
  selectedItemId: string | null;
  dismissedDetailsItemId: string | null;
  selectedItem: Item | null;
  selectedRank: number | null;
  rankedCount: number;
  rankingMode: ListRankingMode;
  isLoadingItems: boolean;
  itemsLoaded: boolean;
  canMutate: boolean;
  workspace: ItemWorkspace;
  onEdit: (focus?: ItemFormField) => void;
  onIconChange: (icon: string | null) => void;
  onDelete: () => void;
  onDetailsClose: () => void;
  onMobileClose: () => void;
  onStartRanking: () => void;
  onEditRank: () => void;
  onEditDetails: () => void;
  wishlist: Wishlist;
  onWishRank: (wish: Wish) => void;
  addToWishlist: boolean;
  children: React.ReactNode;
}

export const ListDetailWorkspaceHost: React.FC<
  ListDetailWorkspaceHostProps
> = ({
  isScreenBusy,
  listTitle,
  selectedItemId,
  dismissedDetailsItemId,
  selectedItem,
  selectedRank,
  rankedCount,
  rankingMode,
  isLoadingItems,
  itemsLoaded,
  canMutate,
  workspace,
  onEdit,
  onDelete,
  onDetailsClose,
  onMobileClose,
  onStartRanking,
  onIconChange,
  onEditRank,
  onEditDetails,
  wishlist,
  onWishRank,
  addToWishlist,
  children,
}) => {
  const colors = useThemeColors();
  const isBusy = workspace.isBusy || isScreenBusy;

  const renderWorkspace = () => {
    if (workspace.mode === 'ranked' && workspace.item && workspace.result)
      return (
        <RankingResultContent
          item={workspace.item}
          result={workspace.result}
          rankingMode={rankingMode}
          onDone={workspace.dismissResult}
        />
      );
    if (workspace.mode === 'ranking' && workspace.view) {
      return (
        <RankingContent
          listTitle={listTitle}
          item={workspace.view.item}
          view={workspace.view}
          isBusy={isBusy}
          rankingMode={rankingMode}
          onAnswer={(answer) => void workspace.answer(answer)}
          onUndo={workspace.undo}
          onCancel={() => void workspace.cancelRanking()}
        />
      );
    }

    if (workspace.mode === 'add' || workspace.mode === 'edit') {
      const scoreEdit = rankingMode === 'score' ? workspace.scoreEdit : null;
      const toWish = workspace.mode === 'add' && addToWishlist;
      return (
        <AddItemContent
          mode={workspace.mode}
          form={workspace.form}
          onFormChange={workspace.setForm}
          fieldErrors={workspace.fieldErrors}
          isBusy={isBusy}
          wishlistOnly={toWish}
          onSubmit={
            toWish
              ? () => void workspace.submitWish()
              : workspace.submitMetadata
          }
          onClose={() => void workspace.requestClose()}
          canEditScore={scoreEdit !== null}
          autoScore={scoreEdit?.autoScore ?? null}
          scoreBounds={scoreEdit?.bounds}
          focusField={workspace.focusField}
          listTitle={listTitle}
          onWishlist={
            workspace.mode === 'add' && !toWish
              ? () => void workspace.submitWish()
              : undefined
          }
          editActions={
            workspace.mode === 'edit' && workspace.item
              ? {
                  onRank: onEditRank,
                  onDetails: onEditDetails,
                  onDelete,
                }
              : undefined
          }
        />
      );
    }

    const wish = wishlist.selected;
    if (wish)
      return (
        <WishDetailContent
          wish={wish}
          listTitle={listTitle}
          canMutate={canMutate}
          isBusy={isBusy}
          onRank={() => onWishRank(wish)}
          onRemove={() => void wishlist.removeWish(wish)}
          onIconChange={(icon) => void wishlist.setWishIcon(wish, icon)}
          onClose={() => wishlist.select(null)}
        />
      );

    if (!selectedItem) {
      if (selectedItemId && (isLoadingItems || !itemsLoaded)) {
        return (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={colors.accent} />
          </View>
        );
      }
      return null;
    }

    return (
      <ItemDetailContent
        item={selectedItem}
        canMutate={canMutate}
        rank={selectedRank}
        rankedCount={rankedCount}
        rankingMode={rankingMode}
        isBusy={isBusy}
        onRank={onStartRanking}
        onEdit={onEdit}
        onDelete={onDelete}
        onClose={onDetailsClose}
        onIconChange={onIconChange}
        listTitle={listTitle}
      />
    );
  };

  return (
    <>
      <View className="flex-1 min-h-0">{children}</View>
      <SheetModal
        visible={
          workspace.mode !== 'closed' ||
          wishlist.selected !== null ||
          (selectedItemId !== null && dismissedDetailsItemId !== selectedItemId)
        }
        accessibilityLabel={
          workspace.mode === 'ranking'
            ? 'Which is better?'
            : workspace.mode === 'ranked'
              ? 'Ranking result'
              : workspace.mode === 'edit'
                ? 'Edit item'
                : workspace.mode === 'add'
                  ? addToWishlist
                    ? 'Add to wishlist'
                    : 'Add item'
                  : (wishlist.selected?.name ??
                    selectedItem?.name ??
                    'Item details')
        }
        onRequestClose={
          workspace.mode === 'closed' && wishlist.selected
            ? () => wishlist.select(null)
            : onMobileClose
        }
      >
        {renderWorkspace()}
      </SheetModal>
    </>
  );
};
