# Cold runs may take 3 minutes; a labeled set gates launch

Cold Monid runs are asynchronous. We accept up to 3 minutes with visible progress, return the first 10 ranked creators when hydration finishes, and hold 60 seconds as the target for warm cache only. Launch is gated on a hand-labeled set of 30 creators across the 3 niches, with most good fits in the top 20; this also makes fit-score weights tunable.
