# Realtime sync latency
This branch starts Ably SDK loading and token acquisition in parallel. It waits for the channel subscription before reporting "Realtime sync connected." The first subscription and a reconnect after a gap each reconcile once instead of scheduling redundant Drive reads at socket-connect and channel-subscribe time.

On sign-in, Google already verified the Drive permission ID. The encrypted session now carries a short-lived channel assertion for up to ten minutes (the existing realtime identity cache lifetime). During that period the Ably endpoints avoid an extra Google token exchange and identity lookup. Older sessions and expired assertions still use the prior validation and cache path. The browser remains subscribe-only, the channel remains account-scoped, and nothing about the plan or Google credentials is passed to Ably.

Drive remains the source of truth. An edit must be written to Drive before notifying Ably, and the receiver reads the current Drive copy before applying it. The fallback timer is unchanged, and conflict/draft protection still applies.

For a real measurement, sign into the same disposable Google account on two browsers on one Preview. Wait for "Realtime sync connected" on both. Time several edits each way with both pages open and compare the Drive write, Ably publish/receive, and receiving Drive reads in DevTools. An update that regularly lands only at the 15-second check is a sign to inspect realtime connection or publish errors, not proof that Ably delivered slowly. No simulated test establishes live round-trip latency.
