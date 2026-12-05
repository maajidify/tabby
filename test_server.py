import base64
import io
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import server

CLAIM = {"transaction": server.SAMPLE["transaction_id"], "recipient": "0.0.10695600", "hbar": "0.1"}


class Request:
    def __init__(self, path, payload):
        data = json.dumps(payload).encode()
        headers = f"POST {path} HTTP/1.0\r\nContent-Length: {len(data)}\r\n\r\n".encode()
        self.stream = io.BytesIO(headers + data)
        self.output = bytearray()

    def makefile(self, *args):
        return self.stream

    def sendall(self, data):
        self.output.extend(data)


def post(path, payload):
    req = Request(path, payload)
    with patch.object(server.Handler, "log_message"):
        server.Handler(req, ("127.0.0.1", 0), None)
    headers, data = req.output.split(b"\r\n\r\n", 1)
    return int(headers.split()[1]), json.loads(data)


class VerificationTests(unittest.TestCase):
    def test_recorded_receipt_and_short_payment(self):
        self.assertEqual(post("/api/sample", CLAIM)[1]["decision"], "match")
        receipt = post("/api/sample", dict(CLAIM, hbar="0.10000001"))[1]
        self.assertEqual(receipt["decision"], "hold")
        self.assertEqual(receipt["credited_tinybars"], "10000000")

    def test_invalid_inputs(self):
        for changes in [{"recipient": "0.0.802"}, {"transaction": "invalid"}, {"hbar": "1e-8"},
                        {"hbar": "0"}, {"hbar": "0.000000001"}]:
            with self.subTest(changes=changes):
                self.assertEqual(post("/api/sample", dict(CLAIM, **changes))[0], 400)

    def test_excludes_failed_token_and_reward_credits(self):
        for changes in [{"result": "INSUFFICIENT_ACCOUNT_BALANCE"},
                        {"token_transfers": [{"account": CLAIM["recipient"]}]},
                        {"staking_reward_transfers": [{"account": CLAIM["recipient"], "amount": 1}]}]:
            receipt = server.verify(server.claim_from(CLAIM), dict(server.SAMPLE, **changes), "test")
            self.assertEqual(receipt["decision"], "hold")

    def test_paid_job_and_retry(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(server, "DB", str(Path(temp) / "test.db")), \
                patch.object(server, "MERCHANT", "0.0.4000"):
            with sqlite3.connect(server.DB) as db:
                db.execute("CREATE TABLE jobs(ticket TEXT PRIMARY KEY, memo TEXT UNIQUE, claim TEXT, payment TEXT UNIQUE, receipt TEXT)")
            status, invoice = post("/api/verify", CLAIM)
            self.assertEqual(status, 402)
            payment_id = "0.0.3000-1796500153-324000875"
            req = {"ticket": invoice["ticket"], "payment": payment_id}
            payment = dict(server.SAMPLE, transaction_id=payment_id, transfers=[{"account": server.MERCHANT, "amount": server.FEE}])
            with patch.object(server, "lookup", return_value=payment):
                self.assertEqual(post("/api/redeem", req)[0], 402)
            payment["memo_base64"] = base64.b64encode(invoice["memo"].encode()).decode()
            with patch.object(server, "lookup", side_effect=[payment, server.SAMPLE]):
                status, first = post("/api/redeem", req)
            self.assertEqual((status, first["decision"]), (200, "match"))
            with patch.object(server, "lookup", side_effect=AssertionError):
                self.assertEqual(post("/api/redeem", req), (200, first))
