# Tabby

Tabby answers one question for a seller agent. Did this Hedera testnet transaction credit the expected recipient with exactly the agreed amount of HBAR? The browser and JSON API return the same decision and the checks behind it. A service operator can charge a fixed testnet HBAR fee per verification.

## Run locally

Requires Python 3.10 or later. From this directory run `python3 server.py` and open http://127.0.0.1:8080. Run the tests with `python3 -m unittest -v`.

Select **Recorded example** and click **Verify payment**. The example uses a saved mirror response for a real transfer of 0.1 HBAR to account `0.0.10695600`. Change the expected amount to 0.11 to see the hold decision. **Live lookup** fetches the entered transaction from the public Hedera testnet mirror and requires internet access. The recorded example works offline. [Example transaction](https://hashscan.io/testnet/transaction/0.0.7399329-1796500168-971366185)

## Agent API

Send this request for a live lookup. Monetary values in requests and receipt fields are decimal strings to preserve tinybar precision.

```sh
curl http://127.0.0.1:8080/api/verify -H 'Content-Type: application/json' \
  -d '{"transaction":"0.0.7399329-1796500168-971366185","recipient":"0.0.10695600","hbar":"0.1"}'
```

A 200 response carries a decision of `match` or `hold`, individual checks, expected and credited tinybars, a consensus timestamp and a HashScan link. A 404 means the transaction is absent from the mirror. A 503 means the mirror could not be reached. Callers should keep the order pending in both cases and may retry. Use `/api/sample` for the recorded transaction.

## Charging for verification

Set `HEDERA_ACCOUNT` to the operator’s numeric testnet account and restart the server. Each live request then returns HTTP 402 with a private ticket, public memo, recipient and a service price of 0.001 HBAR. The buyer sends that amount with the supplied memo using their own testnet wallet, then posts the ticket and service payment transaction ID to `/api/redeem`. The browser supports this flow. Retain the ticket until redemption succeeds.

```json
{"ticket":"<private invoice ticket>","payment":"<service payment transaction ID>"}
```

The service checks the fee transfer and its memo against the invoice before issuing the report. SQLite ties each redeemed payment to one job. Repeating the request with the same ticket returns the saved receipt. Set `TABBY_DB` to choose the database location. The service never needs a signing key.

## Scope

The supported input is a successful, top-level, unscheduled native HBAR transfer to a numeric non-system account above 0.0.1000. The amount check uses the recipient’s net credit after subtracting staking rewards. A match is evidence of a credit. A merchant releasing goods must separately bind that transaction to the buyer’s order and prevent duplicate fulfillment. The recorded transaction is third-party test data. This prototype has yet to demonstrate its own onchain revenue or expenditure.

[ETHGlobal submission details](https://ethglobal.com/events/agenticmarkets/info/details) · [Sponsor prize requirements](https://ethglobal.com/events/agenticmarkets/prizes)
