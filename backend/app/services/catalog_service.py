"""Catalog service loading and filtering the 20-design eyewear manifest."""
from functools import lru_cache
import json
from typing import List, Optional
from app.core.config import get_settings
from app.schemas.eyewear import EyewearDesign


@lru_cache(maxsize=1)
def _load_catalog() -> List[EyewearDesign]:
    path = get_settings().catalog_path
    with path.open('r', encoding='utf-8') as handle:
        raw = json.load(handle)
    return [EyewearDesign.model_validate(item) for item in raw]


def list_eyewear(
    category: Optional[str] = None,
    material: Optional[str] = None,
    color: Optional[str] = None,
    search: Optional[str] = None,
) -> List[EyewearDesign]:
    items = _load_catalog()
    if category:
        cat_low = category.strip().lower()
        items = [i for i in items if i.category.lower() == cat_low]
    if material:
        mat_low = material.strip().lower()
        items = [i for i in items if i.materialType.lower() == mat_low]
    if color:
        col_low = color.strip().lower()
        items = [i for i in items if col_low in [c.lower() for c in i.availableColors]]
    if search:
        q = search.strip().lower()
        items = [
            i for i in items
            if q in i.name.lower() or q in i.category.lower() or q in i.description.lower()
        ]
    return items


def get_eyewear_by_id(eyewear_id: str) -> Optional[EyewearDesign]:
    target = eyewear_id.strip().lower()
    for item in _load_catalog():
        if item.id.lower() == target or item.slug.lower() == target:
            return item
    return None
