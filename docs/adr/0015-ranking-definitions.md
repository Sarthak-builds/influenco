# Fit score definitions for MVP

`niche_match` uses embeddings of captions and hashtags against the product description, cached per creator, with hashtag overlap as the fallback for creators with too few captions. `budget_fit` is 1.0 when the estimated price range is at or below per-creator budget (total budget / creators wanted, default 5), falling linearly to 0 at 2x. The market-match term is added only for Verified creators; MVP weights stay 0.40/0.25/0.15/0.10/0.10.
