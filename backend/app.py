from flask import Flask, request, jsonify
from flask_cors import CORS
from web3 import Web3
from web3.exceptions import Web3RPCError
from dotenv import load_dotenv
import joblib
import math
import pandas as pd
import os
import json
import threading
from pathlib import Path

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_RPC_URL = "https://api.avax-test.network/ext/bc/C/rpc"

# Load environment variables
load_dotenv(BASE_DIR / '.env')
WEB3_PROVIDER_URL = (os.getenv("WEB3_PROVIDER_URL") or DEFAULT_RPC_URL).strip()
PRIVATE_KEY = (os.getenv("PRIVATE_KEY") or "").strip()
CONTRACT_ADDRESS = (os.getenv("CONTRACT_ADDRESS") or "").strip()

# Load contract ABI
with (BASE_DIR / "FundDistribution.json").open("r") as f:
    CONTRACT_ABI = json.load(f)

_web3_lock = threading.Lock()
_w3 = None
_w3_provider_url = None


def _get_account_address():
    """Derive the sender wallet address from PRIVATE_KEY if configured."""
    if not PRIVATE_KEY:
        return ""
    return Web3().eth.account.from_key(PRIVATE_KEY).address


def _get_web3(require_connection=True):
    """Return a cached Web3 client, re-initializing if provider URL changes."""
    global _w3, _w3_provider_url
    provider_url = (os.getenv("WEB3_PROVIDER_URL") or WEB3_PROVIDER_URL or DEFAULT_RPC_URL).strip()
    with _web3_lock:
        if _w3 is None or _w3_provider_url != provider_url:
            _w3 = Web3(Web3.HTTPProvider(provider_url, request_kwargs={'timeout': 15}))
            _w3_provider_url = provider_url
        w3 = _w3
    connected = w3.is_connected()
    if require_connection and not connected:
        raise ConnectionError("Failed to connect to Avalanche Fuji Testnet RPC")
    return w3, connected


def _get_contract(w3):
    """Build a Web3 contract instance for the configured FundDistribution address."""
    if not CONTRACT_ADDRESS or not Web3.is_address(CONTRACT_ADDRESS):
        raise RuntimeError("CONTRACT_ADDRESS is missing or invalid")
    return w3.eth.contract(address=Web3.to_checksum_address(CONTRACT_ADDRESS), abi=CONTRACT_ABI)


# Conversion rate (1 USD = 0.00000001 AVAX for Fuji testnet demos)
USD_TO_AVAX = 0.00000001

CATEGORY_RATIOS = {
    'road': {'materials': 0.4, 'labor': 0.3, 'equipment': 0.2, 'permits': 0.1},
    'hospital': {'medicines': 0.35, 'equipment': 0.3, 'staff': 0.25, 'facilities': 0.1},
    'house': {'materials': 0.5, 'labor': 0.3, 'design': 0.15, 'utilities': 0.05}
}

model = joblib.load(BASE_DIR / 'model.joblib')
preprocessor = joblib.load(BASE_DIR / 'preprocessor.joblib')

@app.route('/', methods=['GET'])
@app.route('/health', methods=['GET'])
def health():
    """Return service status and Avalanche Fuji configuration."""
    connected = False
    chain_id = None
    error_message = None
    account_address = ""

    try:
        account_address = _get_account_address()
    except Exception as exc:
        error_message = f"Invalid PRIVATE_KEY configuration: {exc}"

    try:
        w3, connected = _get_web3(require_connection=False)
        if connected:
            chain_id = w3.eth.chain_id
        elif not error_message:
            error_message = "Unable to reach Avalanche Fuji Testnet RPC"
    except Exception as exc:
        if not error_message:
            error_message = str(exc)

    payload = {
        'status': 'ok' if connected and not error_message else 'degraded',
        'service': 'Funds Distribution System Backend',
        'network': 'Avalanche Fuji Testnet',
        'chain_id': chain_id,
        'connected': connected,
        'contract_address': CONTRACT_ADDRESS,
        'account_address': account_address,
        'endpoints': {
            'POST /predict': 'Predict project budget and category breakdown',
            'POST /distribute_funds': 'Distribute AVAX funds via smart contract'
        }
    }
    if error_message:
        payload['error'] = error_message
    return jsonify(payload)

@app.route('/predict', methods=['POST'])
def predict():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Request body must be valid JSON'}), 400

    project_type = data.get('project_type')
    if project_type not in CATEGORY_RATIOS:
        return jsonify({'error': 'Invalid or missing project_type'}), 400

    try:
        features = {
            'project_type': project_type,
            'duration': float(data['duration']),
            'road_length_km': 0.0,
            'road_avg_traffic': 0.0,
            'road_lanes': 0,
            'hospital_beds': 0.0,
            'hospital_special_units': 0.0,
            'hospital_floors': 0,
            'house_area_sqm': 0.0,
            'house_house_floors': 0,
            'house_rooms': 0
        }

        if project_type == 'road':
            features.update({
                'road_length_km': float(data['length_km']),
                'road_avg_traffic': float(data['avg_traffic']),
                'road_lanes': int(data['lanes'])
            })
        elif project_type == 'hospital':
            features.update({
                'hospital_beds': float(data['beds']),
                'hospital_special_units': float(data['special_units']),
                'hospital_floors': int(data['floors'])
            })
        elif project_type == 'house':
            features.update({
                'house_area_sqm': float(data['area_sqm']),
                'house_house_floors': int(data['house_floors']),
                'house_rooms': int(data['rooms'])
            })
        for key, value in features.items():
            if key != 'project_type' and (not math.isfinite(value) or value <= 0 and key == 'duration'):
                raise ValueError(f'{key} must be a valid number')
    except (KeyError, TypeError, ValueError) as exc:
        return jsonify({'error': f'Invalid or missing project field: {exc}'}), 400

    try:
        input_df = pd.DataFrame([features])
        processed = preprocessor.transform(input_df)
        total = round(float(model.predict(processed)[0]), 2)
        initial_breakdown = {
            category: ratio * total
            for category, ratio in CATEGORY_RATIOS[project_type].items()
        }
        adjusted_breakdown = adjust_breakdown(initial_breakdown, total)

        return jsonify({
            'total_budget': total,
            'breakdown': adjusted_breakdown
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def _submit_and_confirm(w3, tx, private_key):
    """Sign, broadcast, and wait for receipt of a built transaction."""
    signed_tx = w3.eth.account.sign_transaction(tx, private_key)
    tx_hash = w3.eth.send_raw_transaction(signed_tx.raw_transaction)
    tx_hash_hex = tx_hash.to_0x_hex() if hasattr(tx_hash, 'to_0x_hex') else Web3.to_hex(tx_hash)
    print(f"Transaction sent: {tx_hash_hex}")
    tx_receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=120)
    if getattr(tx_receipt, 'status', 1) != 1:
        return jsonify({'error': 'Transaction reverted on-chain', 'tx_hash': tx_hash_hex}), 500
    return jsonify({
        'status': 'success',
        'tx_hash': tx_hash_hex,
        'block_number': tx_receipt.blockNumber
    }), 200


@app.route('/distribute_funds', methods=['POST'])
def distribute_funds():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Request body must be valid JSON'}), 400

    project_type = data.get('project_type')
    breakdown = data.get('breakdown')
    wallets = data.get('wallets')

    if not isinstance(project_type, str) or not project_type.strip():
        return jsonify({'error': 'Missing or invalid project_type'}), 400
    if not isinstance(breakdown, dict) or not breakdown or not isinstance(wallets, dict) or not wallets:
        return jsonify({'error': 'Missing required fields'}), 400
    if set(breakdown.keys()) != set(wallets.keys()):
        return jsonify({'error': 'Breakdown and wallets keys must match'}), 400

    recipients = []
    amounts = []
    for category, raw_amount in breakdown.items():
        wallet = str(wallets[category] or '').strip()
        if not Web3.is_address(wallet):
            return jsonify({'error': f'Invalid wallet address for {category}'}), 400
        try:
            usd_amount = float(raw_amount)
        except (TypeError, ValueError):
            return jsonify({'error': f'Invalid amount for {category}'}), 400
        if not math.isfinite(usd_amount) or usd_amount <= 0:
            return jsonify({'error': f'Amount for {category} must be greater than zero'}), 400

        avax_amount = int(round(usd_amount * USD_TO_AVAX * 10**18))  # AVAX on C-Chain uses 18 decimals
        if avax_amount <= 0:
            return jsonify({'error': f'Converted AVAX amount for {category} must be greater than zero'}), 400

        recipients.append(Web3.to_checksum_address(wallet))
        amounts.append(avax_amount)

    try:
        account_address = _get_account_address()
        if not account_address:
            return jsonify({'error': 'PRIVATE_KEY is not configured on the backend'}), 500
        w3, _ = _get_web3(require_connection=True)
        contract = _get_contract(w3)
    except ConnectionError as exc:
        return jsonify({'error': str(exc)}), 503
    except Exception as exc:
        return jsonify({'error': f'Backend Web3 configuration error: {exc}'}), 500

    tx = None
    try:
        total_wei = sum(amounts)

        # Log inputs
        print(f"Recipients: {recipients}")
        print(f"Amounts (wei): {amounts}")
        print(f"Total AVAX: {total_wei / 10**18}")
        print(f"Project Type: {project_type}")

        # Estimate gas with safety margin; fall back to 300k for multi-recipient transfers
        try:
            estimated_gas = contract.functions.distributeFunds(
                recipients, amounts, project_type
            ).estimate_gas({'from': account_address, 'value': total_wei})
            gas_limit = max(int(estimated_gas * 1.25), 100000)
        except Exception:
            gas_limit = 300000

        gas_price = max(w3.eth.gas_price, w3.to_wei('25', 'gwei'))
        balance = w3.eth.get_balance(account_address)
        max_gas_wei = gas_limit * gas_price
        if balance < total_wei + max_gas_wei:
            return jsonify({
                'error': (
                    f'Insufficient balance: {balance / 10**18:.6f} AVAX available, '
                    f'{(total_wei + max_gas_wei) / 10**18:.6f} AVAX needed'
                )
            }), 400

        nonce = w3.eth.get_transaction_count(account_address, 'pending')
        print(f"Using nonce: {nonce}")

        tx = contract.functions.distributeFunds(
            recipients, amounts, project_type
        ).build_transaction({
            'chainId': w3.eth.chain_id,
            'from': account_address,
            'nonce': nonce,
            'gas': gas_limit,
            'gasPrice': gas_price,
            'value': total_wei
        })

        body, status = _submit_and_confirm(w3, tx, PRIVATE_KEY)
        return body, status

    except (ValueError, Web3RPCError) as e:
        if tx is not None and 'replacement transaction underpriced' in str(e).lower():
            try:
                retry_gas_price = max(int(tx['gasPrice'] * 1.5), w3.to_wei('50', 'gwei'))
                nonce = w3.eth.get_transaction_count(account_address, 'pending')
                print(f"Retrying with nonce {nonce} and gasPrice {retry_gas_price}")
                tx['gasPrice'] = retry_gas_price
                tx['nonce'] = nonce
                body, status = _submit_and_confirm(w3, tx, PRIVATE_KEY)
                return body, status
            except Exception as retry_err:
                return jsonify({'error': str(retry_err)}), 500
        return jsonify({'error': str(e)}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def adjust_breakdown(breakdown, total):
    current_sum = sum(breakdown.values())
    if current_sum == 0:
        return {k: round(float(v), 2) for k, v in breakdown.items()}
    adjustment = float(total) / float(current_sum)
    adjusted = {k: round(float(v) * adjustment, 2) for k, v in breakdown.items()}
    diff = round(float(total) - sum(adjusted.values()), 2)
    if diff != 0:
        largest_category = max(adjusted, key=adjusted.get)
        adjusted[largest_category] = round(adjusted[largest_category] + diff, 2)
    return adjusted

if __name__ == '__main__':
    port = int(os.getenv('PORT', '5000'))
    host = '0.0.0.0' if os.getenv('PORT') else '127.0.0.1'
    app.run(host=host, port=port)