"""Tabby, a Hedera testnet payment verification service."""
import base64
import json
import os
import re
import secrets
import sqlite3
from contextlib import closing
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
MIRROR = "https://testnet.mirrornode.hedera.com/api/v1/transactions/"
SAMPLE = json.loads((ROOT / "sample.json").read_text())["transactions"][0]
FEE = 100_000  # 0.001 HBAR in tinybars
MERCHANT = os.getenv("HEDERA_ACCOUNT", "")
DB = os.getenv("TABBY_DB", str(ROOT / "tabby.sqlite3"))
ACCOUNT = re.compile(r"0\.0\.[1-9][0-9]{0,17}")
TX = re.compile(r"0\.0\.[1-9][0-9]{0,17}-[0-9]{1,12}-[0-9]{9}")


class Problem(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


def user_account(value):
    return bool(isinstance(value, str) and ACCOUNT.fullmatch(value) and int(value[4:]) > 1000)


def tx_id(value):
    if not isinstance(value, str) or not TX.fullmatch(value):
        raise Problem(400, "Enter a transaction ID in mirror node format.")
    return value


def claim_from(data):
    recipient = data.get("recipient")
    if not user_account(recipient):
        raise Problem(400, "Enter a numeric, non-system recipient account above 0.0.1000.")
    amount = data.get("hbar")
    if not isinstance(amount, str) or not re.fullmatch(r"[0-9]{1,10}(\.[0-9]{1,8})?", amount):
        raise Problem(400, "Enter a positive HBAR amount with up to eight decimal places.")
    whole, _, fraction = amount.partition(".")
    tinybars = int(whole) * 100_000_000 + int(fraction.ljust(8, "0"))
    if tinybars <= 0:
        raise Problem(400, "The expected amount must exceed zero.")
    return {"transaction": tx_id(data.get("transaction")), "recipient": recipient, "tinybars": tinybars}


def lookup(tx):
    try:
        with urlopen(MIRROR + tx, timeout=8) as response:
            rows = json.load(response)["transactions"]
    except HTTPError as exc:
        if exc.code == 404:
            raise Problem(404, "Transaction has not appeared on the testnet mirror.") from exc
        raise Problem(503, "Hedera mirror is unavailable. Retry shortly.") from exc
    except (URLError, TimeoutError, ValueError, KeyError) as exc:
        raise Problem(503, "Could not read the testnet mirror. Retry shortly.") from exc
    candidates = [r for r in rows if r["transaction_id"] == tx and r["nonce"] == 0
                  and r["scheduled"] is False and r["result"] != "DUPLICATE_TRANSACTION"]
    if len(candidates) != 1:
        raise Problem(422, "Could not identify one top-level unscheduled transaction.")
    return candidates[0]


def verify(claim, row, source):
    recipient = claim["recipient"]
    credited = sum(t["amount"] for t in row["transfers"] if t["account"] == recipient)
    rewards = sum(t["amount"] for t in row["staking_reward_transfers"] if t["account"] == recipient)
    checks = {
        "Consensus succeeded": row["result"] == "SUCCESS",
        "Native HBAR transfer": row["name"] == "CRYPTOTRANSFER" and not row["token_transfers"] and not row["nft_transfers"],
        "Ordinary recipient": user_account(recipient) and row["node"] != recipient,
        "Exact net credit": credited - rewards == claim["tinybars"],
    }
    return {"decision": "match" if all(checks.values()) else "hold", "source": source,
            "network": "testnet", "checks": checks, "transaction": row["transaction_id"],
            "recipient": recipient, "expected_tinybars": str(claim["tinybars"]),
            "credited_tinybars": str(credited - rewards), "consensus": row["consensus_timestamp"],
            "hashscan": "https://hashscan.io/testnet/transaction/" + row["transaction_id"]}


def dispatch(path, data):
    if path == "/api/sample":
        claim = claim_from(data)
        if claim["transaction"] != SAMPLE["transaction_id"]:
            raise Problem(400, "Use live lookup for a different transaction.")
        return 200, verify(claim, SAMPLE, "Recorded testnet example")
    if path == "/api/verify":
        claim = claim_from(data)
        if not MERCHANT:
            return 200, verify(claim, lookup(claim["transaction"]), "Live mirror lookup")
        ticket = secrets.token_urlsafe(24)
        memo = "tabby-" + secrets.token_hex(12)
        with closing(sqlite3.connect(DB)) as db, db:
            db.execute("INSERT INTO jobs(ticket, memo, claim) VALUES(?,?,?)",
                       (ticket, memo, json.dumps(claim)))
        return 402, {"ticket": ticket, "memo": memo, "recipient": MERCHANT,
                     "fee_hbar": "0.001", "network": "testnet", "redeem": "/api/redeem"}
    if path == "/api/redeem" and MERCHANT:
        ticket = data.get("ticket")
        if not isinstance(ticket, str):
            raise Problem(400, "Provide the private invoice ticket.")
        with closing(sqlite3.connect(DB)) as db, db:
            job = db.execute("SELECT memo,claim,receipt FROM jobs WHERE ticket=?", (ticket,)).fetchone()
            if not job:
                raise Problem(404, "Unknown invoice.")
            memo, claim, receipt = job
            if receipt:
                return 200, json.loads(receipt)
            payment = lookup(tx_id(data.get("payment")))
            fee_claim = {"recipient": MERCHANT, "tinybars": FEE}
            fee = verify(fee_claim, payment, "Live mirror lookup")
            if fee["decision"] != "match" or payment["memo_base64"] != base64.b64encode(memo.encode()).decode():
                raise Problem(402, "Payment must match this invoice's account, fee and memo.")
            claim = json.loads(claim)
            result = verify(claim, lookup(claim["transaction"]), "Live mirror lookup")
            result["service_payment"] = fee["hashscan"]
            db.execute("UPDATE jobs SET payment=?, receipt=? WHERE ticket=? AND receipt IS NULL",
                       (payment["transaction_id"], json.dumps(result), ticket))
            receipt = db.execute("SELECT receipt FROM jobs WHERE ticket=?", (ticket,)).fetchone()[0]
            return 200, json.loads(receipt)
    raise Problem(404, "Unknown endpoint.")


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                raise Problem(400, "Send a JSON object of up to 8 KB.")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise Problem(400, "Send a JSON object.")
            status, result = dispatch(self.path, data)
        except Problem as exc:
            status, result = exc.status, {"error": str(exc)}
        except (ValueError, UnicodeError):
            status, result = 400, {"error": "Invalid JSON request."}
        body = json.dumps(result).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    if MERCHANT:
        if not user_account(MERCHANT):
            raise SystemExit("HEDERA_ACCOUNT must be an ordinary numeric testnet account.")
        with closing(sqlite3.connect(DB)) as db, db:
            db.execute("""CREATE TABLE IF NOT EXISTS jobs (
                ticket TEXT PRIMARY KEY, memo TEXT UNIQUE, claim TEXT NOT NULL,
                payment TEXT UNIQUE, receipt TEXT)""")
    port = int(os.getenv("PORT", "8080"))
    with ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT / "web"))) as server:
        print(f"Tabby at http://127.0.0.1:{port}", flush=True)
        server.serve_forever()
