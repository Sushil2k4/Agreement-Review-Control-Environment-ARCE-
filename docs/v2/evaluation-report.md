# Offline evaluation

Run python -m app.evaluate in the API container. The 36 pipe-delimited fixtures in backend/app/fixtures.tsv each specify an active illustrative policy, a target passage, a relevance bit, a category and the expected flag. The pool contains the target at rotating positions among three distractors. There are 23 positive queries and 13 with no relevant passage. We tuned on this same set. Treat these measurements as regression diagnostics.

| Search and threshold | Micro precision at up to 3 | Recall@3 | MRR@3 | Correct negative abstentions |
| --- | ---: | ---: | ---: | ---: |
| BM25 0.49 | .5000 | .6522 | .6522 | 5/13 |
| Latent 0.49 | .4423 | 1.0000 | .9565 | 2/13 |
| Hybrid .30 | .5122 | .9130 | .9130 | 5/13 |
| Hybrid .40 | .7000 | .9130 | .9130 | 6/13 |
| Hybrid .49 | .9545 | .9130 | .9130 | 12/13 |
| Hybrid .56 | .9545 | .9130 | .9130 | 12/13 |
| Hybrid .65 | .9375 | .6522 | .6522 | 12/13 |

Precision counts relevant passages among all returned slots without padding. MRR averages the reciprocal first relevant rank over positive queries with misses scored zero. The selected .49 retained 21 positives in 22 results. Both .49 and .56 gave the same trade-off. The unpenalized hybrid at .49 returned 45 results with .5111 precision, motivating a penalty for isolated terms.

The ingestion path recovered 144/144 exact fields on repeated clean title, parties and ISO date templates. Classification was 28/36. Policy checks counted 22 true positives, four false positives and three false negatives, yielding .8462 precision, .8800 recall and .8627 F1. Required inspection counts as a flag. Negation, misleading context and paraphrases remain difficult. Date ordering and changed version behavior are tested separately.

Eleven simulated provider responses included one explicit abstention, malformed JSON, an extra decision key, and wrong version, clause, policy, policy revision, page, section and quote values. Nine passed schema validation. One citation survived, with 1/1 valid evidence references and 0/1 unsupported retained citations. Wrong references are also tested in isolation. These are validator results only. No live LLM was evaluated. Independent multi-document and adversarial holdouts are needed before drawing accuracy conclusions.
