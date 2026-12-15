import type { Item, Wish } from './itemsService.ts';
import type { ListRankingMode } from './listsService.ts';
import { formatScore } from './rankingEngine.ts';

const oneLine = (text: string | null) =>
  (text ?? '').replace(/\s+/g, ' ').trim();

export function buildListExport(list: {
  title: string;
  description: string | null;
  rankingMode: ListRankingMode;
  items: Pick<Item, 'name' | 'description' | 'rating'>[];
  wishes: Pick<Wish, 'name' | 'description'>[];
}): string {
  const scored = list.rankingMode === 'score';
  const header = [`# ${oneLine(list.title)}`];
  const description = oneLine(list.description);
  if (description) header.push(description);
  const sections = [
    header.join('\n'),
    `This is a personal ranked list exported from TierNerd. The owner ranked the items by comparing them head to head. 1 is their favorite.${scored ? ' Scores are out of 10.' : ''} Notes after "|" are the owner's own words.`,
  ];
  if (list.items.length > 0) {
    sections.push(
      [
        `## Ranked (${list.items.length} item${list.items.length === 1 ? '' : 's'}, best first)`,
        ...list.items.map((item, index) =>
          [
            `${index + 1}. ${oneLine(item.name)}`,
            scored ? `${formatScore(item.rating)}/10` : '',
            oneLine(item.description),
          ]
            .filter(Boolean)
            .join(' | ')
        ),
      ].join('\n')
    );
  }
  if (list.wishes.length > 0) {
    sections.push(
      [
        `## Wishlist (${list.wishes.length} item${list.wishes.length === 1 ? '' : 's'}, wants to try, not ranked yet)`,
        ...list.wishes.map((wish) =>
          [`- ${oneLine(wish.name)}`, oneLine(wish.description)]
            .filter(Boolean)
            .join(' | ')
        ),
      ].join('\n')
    );
  }
  return sections.join('\n\n');
}

export function listExportFileName(title: string): string {
  const stem = Array.from(
    title
      .replace(/[\p{Cc}/\\:*?"<>|#%]/gu, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[. ]+/, '')
  )
    .slice(0, 60)
    .join('')
    .trim();
  return `${stem || 'TierNerd list'}.txt`;
}
