---
"landscape-ui": patch
---

Approving pending instances now offers an optional per-instance "existing instance" picker, matching the legacy UI. Choosing one sends `existing_ids.<pendingId>=<existingId>` to `AcceptPendingComputers`, so the pending computer replaces a computer that lost its registration instead of creating a duplicate. The form excludes an existing instance already chosen for another pending instance, warns when the replaced instance will be moved into the selected access group, and lists the replacements in the confirmation dialog and the success notification.
