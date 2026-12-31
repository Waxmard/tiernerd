from app.db.models import Item as ItemModel


def get_items_best_first(items: list[ItemModel]) -> list[ItemModel]:
    return sorted(items, key=lambda i: i.position, reverse=True)
