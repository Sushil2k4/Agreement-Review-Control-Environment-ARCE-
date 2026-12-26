> Historical MVP specification. See [ARCE 2.0](v2/implementation-status.md) for the current design and verification.

# Trust boundaries
Bind locally. Actors are self-declared and the demo has no access controls. Use synthetic data only. Keep secrets outside Git. Discard input paths, reject invalid encodings, bound bytes and pages and render source as text. Native parsers still present resource and vulnerability risk. Isolate parsing before accepting untrusted traffic.

Treat sources and model output as hostile data. Enable outbound analysis only with authorization to disclose snippets. Validate quotes and rule references. A real quote cannot prove interpretation. Before wider use require identity, authorization, retention controls, backup testing and independent audit storage.
