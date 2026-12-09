"""Explainable facial geometry eyewear recommendation engine."""
from app.schemas.eyewear import RecommendationRequest, RecommendationResponse, RecommendedItem
from app.services.catalog_service import list_eyewear
from engine.face_geometry import classify_face_shape

_SHAPE_EXPLANATIONS = {
    'Round': 'Balanced angular frames (wayfarer, rectangle, geometric, or cat-eye silhouettes) add visual contrast against softer curved facial contours.',
    'Square': 'Curved, round, oval, aviator, and butterfly silhouettes help soften prominent jawline and forehead angles.',
    'Oval': 'Balanced width-to-length facial proportions pair well with most bridge widths and frame geometries.',
    'Heart': 'Frames with balanced lower curvature or rimless/aviator profiles offset a wider forehead and narrower chin.',
    'Diamond': 'Top-heavy browline, cat-eye, oval, and rimless geometries complement high cheekbones and tapered jaw/forehead lines.',
    'Oblong': 'Wider oversized, square, shield, and aviator silhouettes add horizontal balance across vertical facial proportions.',
}


def compute_recommendations(req: RecommendationRequest) -> RecommendationResponse:
    shape = classify_face_shape(
        req.widthToLengthRatio,
        req.jawToForeheadRatio,
        req.cheekToJawRatio,
    )
    items = list_eyewear()
    pref_cats = {c.strip().lower() for c in req.preferredCategories}
    pref_mats = {m.strip().lower() for m in req.preferredMaterials}

    scored: list[RecommendedItem] = []
    for design in items:
        score = 55.0
        reasons: list[str] = []

        if shape in design.faceProportions:
            rank_bonus = max(0, 4 - design.faceProportions.index(shape)) * 4.5
            score += 24.0 + rank_bonus
            reasons.append(f'{design.category} silhouette complements {shape.lower()} facial proportions.')
        else:
            reasons.append(f'Alternative contrast option for {shape.lower()} proportions.')

        if design.category.lower() in pref_cats:
            score += 12.0
            reasons.append(f'Matches selected {design.category} category preference.')
        if design.materialType.lower() in pref_mats:
            score += 8.0
            reasons.append(f'Features preferred {design.materialType.replace("-", " ")} finish.')

        if design.hasNosePads and req.symmetryScore < 0.94:
            score += 3.0
            reasons.append('Adjustable nose pads improve bridge balance.')

        scored.append(
            RecommendedItem(
                design=design,
                compatibilityScore=round(min(99.0, score), 1),
                reasons=reasons,
            )
        )

    scored.sort(key=lambda item: item.compatibilityScore, reverse=True)
    return RecommendationResponse(
        estimatedShape=shape,
        measurements={
            'widthToLengthRatio': round(req.widthToLengthRatio, 3),
            'jawToForeheadRatio': round(req.jawToForeheadRatio, 3),
            'cheekToJawRatio': round(req.cheekToJawRatio, 3),
            'symmetryScore': round(req.symmetryScore, 3),
        },
        topRecommendations=scored[:4],
        alternatives=scored[4:8],
        limitations=[
            _SHAPE_EXPLANATIONS.get(shape, ''),
            'Facial proportion estimates are heuristic geometric ratios sensitive to camera angle, lens distortion, and expression.',
            'Recommendations reflect geometric frame contrast heuristics rather than clinical optics or subjective attractiveness.',
        ],
    )
