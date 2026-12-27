# Performance and availability

Headless Chrome on Windows, 1440 × 960, localhost:5173 production assets, live development Clerk, uncontrolled network and competing host work. Single runs on either side of the change. These are observations, not field percentiles.

| Metric | Baseline | After |
| --- | ---: | ---: |
| Sign-in LCP | 3712 ms | 9932 ms |
| Overview LCP | 2888 ms | 3592 ms |
| Overview CLS | 0.00036 | 0.04001 |
| Overview maximum sampled event | 128 ms | 128 ms |

Both LCP values worsened and miss 2500 ms. Gzip was absent in the baseline proxy configuration. The updated JavaScript response returned Content-Encoding gzip. This saves bytes but did not establish faster rendering. No causal attribution to gzip, WebGL, DNS or Clerk is possible from these samples. Clerk initialization gates entry. Protected calls still require live directory and session checks. Profile each dependency separately under repeatable cold and warm conditions before beta. No field INP or sustained FPS measurement.

## Local load

PostgreSQL arce_rehearsal on a 16-logical-processor Windows host. FastAPI TestClient with injected synthetic authentication in a Linux container, 150 requests per batch split equally among list, detail, findings, search and audit. No load sent to Clerk. Process CPU as percent of one core and peak resident set in KiB exclude PostgreSQL and browser processes.

| Workers | Requests/s | Median ms | p95 ms | CPU | Peak RSS | Connections still checked out |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 47.4 | 20.2 | 29.2 | 88 | 192208 | 0 |
| 2 | 69.0 | 26.8 | 37.2 | 107 | 192208 | 0 |
| 4 | 62.9 | 61.4 | 104.9 | 113 | 192352 | 0 |
| 4 | 55.8 | 68.3 | 101.3 | 112 | 192612 | 0 |

Zero failed reads in 600 calls. Throughput peaked at two workers and tail latency increased at four. This short repeat does not rule out leaks during an extended soak. TXT and PDF ingestion and concurrent reviews were separate correctness checks.

With only the isolated database stopped, liveness stayed 200 and readiness returned 503. After restart readiness recovered to 200, event count and maximum sequence matched and all 41 events verified.
