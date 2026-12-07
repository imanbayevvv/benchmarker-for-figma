# Roadmap

Ideas for the next versions. Nothing here is built yet.

## Next

### Guarantee the main products of the tier list when SCRN tags miss them

SCRN is searched by flow-type tags and Russian title words that the model picks. A main product of the topic's tier
list can be missing from the results simply because the model's tags don't match how SCRN tagged that product's flow.
For example, for a returns task the broad words found Ozon, while the model's narrower tags did not.

The idea: after the search, check which main products of the topic (`main` in the tier list) are absent from the deck.
For each of them, make one targeted SCRN lookup (the product's flows filtered by the task's words, or by the
screen type of the flow) and add the best match to the deck. The server already logs these products as
"Main products missing from results", so the check is half done.

Open questions: how many extra SCRN requests are acceptable (SCRN rate-limits), and whether the same
fallback is worth doing for Mobbin, where a main product can be missing for other reasons.
