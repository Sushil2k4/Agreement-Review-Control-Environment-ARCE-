# Defects and limitations

| ID | Priority | Reproduction and cause | Change and verification |
| --- | --- | --- | --- |
| D1 | High | Baseline POST and PUT users committed without an audit append. Membership changes could not be attributed. | Append in the same transaction, verify chain and show admin history. Tested admission, state changes and failed append rollback. |
| D2 | High | Code review found simultaneous cross-demotions could both pass an earlier role check. The pre-fix race was not reproduced. | Serialize administrator rows in UUID order and refresh acting admin before mutation. Self edits remain forbidden. |
| D3 | Medium | Browser tests saw DNS failures on a dynamic Clerk Protect client host. | Open. Keep strict browser diagnostics and provider protections. |
| D4 | Medium | Both observed baseline LCP values exceeded 2.5 seconds. | Enable static compression. Re-measure before claiming improvement. |
| D5 | Low | Text-only Retry selector also matched new help copy. | Select button by role. Fresh identity rerun passed. |

An authenticated account without membership receiving 403 is expected behavior.
