# Yari photoreal turn: two drafts, both rejected (not shipped)

Method as for the other exhibits (D21): seedance_2_5 `video_edit`, 480p, on this project's own 360° render of
`models/yari-edo-schematic.glb`. Both drafts failed the eye check for invented features, so the yari exhibit has
no AI clip; its live 3D turn is unaffected.

1. Job a4d6b4a9-4064-479a-b90c-89dd3ce70c9e (28 credits). Prompt as for the naginata, but describing "a straight
   double-edged blade of triangular section with a long tang", and forbidding "a wooden shaft, collar, sheath,
   tassel". Result: the solid rectangular tang became a round hollow tube, so the head reads as socketed. Japanese
   yari are tanged, so this is a historical error. Scores (scripts/ai-turntable/edit-score.py): best-match IoU
   mean 0.77, min 0.48, 4 frames below 0.5.
2. Job b9eacc65-4774-4450-9179-742d70271156 (28 credits). Same, adding: "The tang (the brown section) is a SOLID,
   flat-sided, rectangular iron bar that tapers to a blunt closed end ... not round, not a tube, not a socket, and
   has no hole or opening at its end." Result: no socket, but a round knob was added to the tang end (a dagger-like
   pommel the model does not have), and the cast shadow returned. Scores: mean 0.76, min 0.60, loop seam IoU 0.81
   (source 0.95), last frame matches the end of the source turn at only 0.63.

Possible cause (inference, not tested): in our render several yari blade faces are lit almost black and the tang
end is a thin, ambiguous silhouette, which leaves the model room to invent. A re-render with fill light might help.
