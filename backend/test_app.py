import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from web3 import Web3
from web3.exceptions import Web3RPCError

import app as backend_app


class BackendAppTests(unittest.TestCase):
    def setUp(self):
        self.client = backend_app.app.test_client()

    def test_health_degraded_when_rpc_disconnected(self):
        mock_w3 = MagicMock()
        mock_w3.is_connected.return_value = False
        with patch.object(backend_app, "_get_web3", return_value=(mock_w3, False)):
            response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "degraded")
        self.assertFalse(data["connected"])
        self.assertTrue(data["contract_address"].startswith("0x"))

    def test_health_ok_when_rpc_connected(self):
        mock_w3 = MagicMock()
        mock_w3.is_connected.return_value = True
        mock_w3.eth.chain_id = 43113
        with patch.object(backend_app, "_get_web3", return_value=(mock_w3, True)):
            response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertTrue(data["connected"])
        self.assertEqual(data["chain_id"], 43113)

    def test_predict_all_project_types_and_breakdown_sum(self):
        payloads = [
            {"project_type": "road", "duration": 8, "length_km": 12, "avg_traffic": 2400, "lanes": 4},
            {"project_type": "hospital", "duration": 18, "beds": 180, "special_units": 5, "floors": 6},
            {"project_type": "house", "duration": 10, "area_sqm": 240, "house_floors": 2, "rooms": 6},
        ]
        for payload in payloads:
            response = self.client.post("/predict", json=payload)
            self.assertEqual(response.status_code, 200)
            data = response.get_json()
            self.assertIsInstance(data["total_budget"], float)
            self.assertGreater(data["total_budget"], 0)
            self.assertAlmostEqual(sum(data["breakdown"].values()), data["total_budget"], places=2)

    def test_predict_validation_errors_return_400(self):
        self.assertEqual(self.client.post("/predict", data="not json", content_type="text/plain").status_code, 400)
        self.assertEqual(self.client.post("/predict", json={"project_type": "bridge", "duration": 5}).status_code, 400)
        self.assertEqual(self.client.post("/predict", json={"project_type": "road", "duration": 5}).status_code, 400)
        self.assertEqual(
            self.client.post(
                "/predict",
                json={"project_type": "road", "duration": 0, "length_km": 5, "avg_traffic": 1000, "lanes": 2},
            ).status_code,
            400,
        )

    def test_distribute_funds_validation(self):
        bad_wallet = {
            "project_type": "road",
            "breakdown": {"materials": 1000, "labor": 1000},
            "wallets": {"materials": "not-an-address", "labor": "0x0000000000000000000000000000000000000022"},
        }
        self.assertEqual(self.client.post("/distribute_funds", json=bad_wallet).status_code, 400)

        zero_amount = {
            "project_type": "road",
            "breakdown": {"materials": 0, "labor": 1000},
            "wallets": {
                "materials": "0x0000000000000000000000000000000000000011",
                "labor": "0x0000000000000000000000000000000000000022",
            },
        }
        self.assertEqual(self.client.post("/distribute_funds", json=zero_amount).status_code, 400)

    def test_distribute_funds_rpc_unavailable_returns_503(self):
        payload = {
            "project_type": "road",
            "breakdown": {"materials": 100000},
            "wallets": {"materials": "0x0000000000000000000000000000000000000011"},
        }
        with patch.object(backend_app, "_get_web3", side_effect=ConnectionError("RPC down")):
            response = self.client.post("/distribute_funds", json=payload)
        self.assertEqual(response.status_code, 503)
        self.assertIn("RPC down", response.get_json()["error"])

    def test_distribute_funds_underpriced_retry_and_success(self):
        payload = {
            "project_type": "road",
            "breakdown": {"materials": 400000, "labor": 300000},
            "wallets": {
                "materials": "0x0000000000000000000000000000000000000011",
                "labor": "0x0000000000000000000000000000000000000022",
            },
        }
        mock_w3 = MagicMock()
        mock_w3.eth.gas_price = 25_000_000_000
        mock_w3.eth.chain_id = 43113
        mock_w3.eth.get_balance.return_value = 10**18
        mock_w3.eth.get_transaction_count.return_value = 7
        mock_w3.to_wei.side_effect = Web3.to_wei
        mock_w3.eth.account.sign_transaction.return_value = SimpleNamespace(raw_transaction=b"\x01")
        tx_hash = MagicMock()
        tx_hash.to_0x_hex.return_value = "0x" + "a" * 64
        mock_w3.eth.send_raw_transaction.side_effect = [
            Web3RPCError("replacement transaction underpriced"),
            tx_hash,
        ]
        mock_w3.eth.wait_for_transaction_receipt.return_value = SimpleNamespace(status=1, blockNumber=12345)

        mock_fn = MagicMock()
        mock_fn.estimate_gas.return_value = 100000
        mock_fn.build_transaction.side_effect = lambda tx: dict(tx, data="0x")
        mock_contract = MagicMock()
        mock_contract.functions.distributeFunds.return_value = mock_fn

        with patch.object(backend_app, "_get_account_address", return_value="0x" + "1" * 40), \
             patch.object(backend_app, "_get_web3", return_value=(mock_w3, True)), \
             patch.object(backend_app, "_get_contract", return_value=mock_contract), \
             patch.object(backend_app, "PRIVATE_KEY", "1" * 64):
            response = self.client.post("/distribute_funds", json=payload)

        self.assertEqual(response.status_code, 200)
        data = response.get_json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["tx_hash"], "0x" + "a" * 64)
        self.assertEqual(data["block_number"], 12345)

    def test_distribute_funds_reverted_tx_returns_500(self):
        payload = {
            "project_type": "road",
            "breakdown": {"materials": 400000},
            "wallets": {"materials": "0x0000000000000000000000000000000000000011"},
        }
        mock_w3 = MagicMock()
        mock_w3.eth.gas_price = 25_000_000_000
        mock_w3.eth.chain_id = 43113
        mock_w3.eth.get_balance.return_value = 10**18
        mock_w3.eth.get_transaction_count.return_value = 1
        mock_w3.to_wei.side_effect = Web3.to_wei
        mock_w3.eth.account.sign_transaction.return_value = SimpleNamespace(raw_transaction=b"\x01")
        tx_hash = MagicMock()
        tx_hash.to_0x_hex.return_value = "0x" + "b" * 64
        mock_w3.eth.send_raw_transaction.return_value = tx_hash
        mock_w3.eth.wait_for_transaction_receipt.return_value = SimpleNamespace(status=0, blockNumber=99)

        mock_fn = MagicMock()
        mock_fn.estimate_gas.return_value = 100000
        mock_fn.build_transaction.side_effect = lambda tx: dict(tx, data="0x")
        mock_contract = MagicMock()
        mock_contract.functions.distributeFunds.return_value = mock_fn

        with patch.object(backend_app, "_get_account_address", return_value="0x" + "1" * 40), \
             patch.object(backend_app, "_get_web3", return_value=(mock_w3, True)), \
             patch.object(backend_app, "_get_contract", return_value=mock_contract), \
             patch.object(backend_app, "PRIVATE_KEY", "1" * 64):
            response = self.client.post("/distribute_funds", json=payload)

        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json()["tx_hash"], "0x" + "b" * 64)

    def test_distribute_funds_insufficient_balance_returns_400(self):
        payload = {
            "project_type": "road",
            "breakdown": {"materials": 400000},
            "wallets": {"materials": "0x0000000000000000000000000000000000000011"},
        }
        mock_w3 = MagicMock()
        mock_w3.eth.gas_price = 25_000_000_000
        mock_w3.eth.get_balance.return_value = 1000
        mock_w3.to_wei.side_effect = Web3.to_wei

        mock_fn = MagicMock()
        mock_fn.estimate_gas.return_value = 100000
        mock_contract = MagicMock()
        mock_contract.functions.distributeFunds.return_value = mock_fn

        with patch.object(backend_app, "_get_account_address", return_value="0x" + "1" * 40), \
             patch.object(backend_app, "_get_web3", return_value=(mock_w3, True)), \
             patch.object(backend_app, "_get_contract", return_value=mock_contract):
            response = self.client.post("/distribute_funds", json=payload)

        self.assertEqual(response.status_code, 400)
        self.assertIn("Insufficient balance", response.get_json()["error"])


if __name__ == "__main__":
    unittest.main()
