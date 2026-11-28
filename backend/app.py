from flask import Flask, request, jsonify
from flask_cors import CORS
from web3 import Web3
from dotenv import load_dotenv
import joblib
import pandas as pd
import os
import json
from pathlib import Path

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent

# Load environment variables
load_dotenv(BASE_DIR / '.env')
WEB3_PROVIDER_URL = os.getenv("WEB3_PROVIDER_URL", "https://api.avax-test.network/ext/bc/C/rpc").strip()
PRIVATE_KEY = os.getenv("PRIVATE_KEY", "").strip()
CONTRACT_ADDRESS = os.getenv("CONTRACT_ADDRESS", "").strip()

# Initialize Web3 (Avalanche Fuji Testnet)
w3 = Web3(Web3.HTTPProvider(WEB3_PROVIDER_URL))
if not w3.is_connected():
    raise Exception("Failed to connect to Avalanche Fuji Testnet")

# Load contract ABI
with (BASE_DIR / "FundDistribution.json").open("r") as f:
    contract_abi = json.load(f)

contract = w3.eth.contract(address=w3.to_checksum_address(CONTRACT_ADDRESS), abi=contract_abi)

# Your wallet address
ACCOUNT_ADDRESS = w3.eth.account.from_key(PRIVATE_KEY).address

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
    return jsonify({
        'status': 'ok',
        'service': 'Funds Distribution System Backend',
        'network': 'Avalanche Fuji Testnet',
        'chain_id': w3.eth.chain_id,
        'connected': w3.is_connected(),
        'contract_address': CONTRACT_ADDRESS,
        'account_address': ACCOUNT_ADDRESS,
        'endpoints': {
            'POST /predict': 'Predict project budget and category breakdown',
            'POST /distribute_funds': 'Distribute AVAX funds via smart contract'
        }
    })

@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.json
        project_type = data['project_type']
        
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

        input_df = pd.DataFrame([features])
        processed = preprocessor.transform(input_df)
        total = model.predict(processed)[0]
        initial_breakdown = {
            category: ratio * total
            for category, ratio in CATEGORY_RATIOS[project_type].items()
        }
        adjusted_breakdown = adjust_breakdown(initial_breakdown, total)

        return jsonify({
            'total_budget': round(total, 2),
            'breakdown': adjusted_breakdown
        })
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/distribute_funds', methods=['POST'])
def distribute_funds():
    try:
        data = request.json
        project_type = data.get('project_type')
        breakdown = data.get('breakdown')
        wallets = data.get('wallets')

        if not all([project_type, breakdown, wallets]):
            return jsonify({'error': 'Missing required fields'}), 400
        if set(breakdown.keys()) != set(wallets.keys()):
            return jsonify({'error': 'Breakdown and wallets keys must match'}), 400

        recipients = []
        amounts = []
        for category in breakdown:
            if not w3.is_address(wallets[category]):
                return jsonify({'error': f'Invalid wallet address for {category}'}), 400
            recipients.append(w3.to_checksum_address(wallets[category]))
            avax_amount = int(breakdown[category] * USD_TO_AVAX * 10**18)  # AVAX on C-Chain uses 18 decimals
            amounts.append(avax_amount)

        # Log inputs
        print(f"Recipients: {recipients}")
        print(f"Amounts (wei): {amounts}")
        print(f"Total AVAX: {sum(amounts) / 10**18}")
        print(f"Project Type: {project_type}")

        # Check balance
        balance = w3.eth.get_balance(ACCOUNT_ADDRESS)
        total_avax_needed = sum(amounts) / 10**18
        if balance / 10**18 < total_avax_needed + 0.025:  # Include gas estimate
            return jsonify({'error': f'Insufficient balance: {balance / 10**18} AVAX available, {total_avax_needed + 0.025} AVAX needed'}), 400

        # Get gas price
        gas_price = max(w3.eth.gas_price, w3.to_wei('25', 'gwei'))

        # Get nonce
        nonce = w3.eth.get_transaction_count(ACCOUNT_ADDRESS, 'pending')
        print(f"Using nonce: {nonce}")

        # Build transaction
        tx = contract.functions.distributeFunds(
            recipients, amounts, project_type
        ).build_transaction({
            'chainId': w3.eth.chain_id,
            'from': ACCOUNT_ADDRESS,
            'nonce': nonce,
            'gas': 2000000,
            'gasPrice': gas_price,
            'value': sum(amounts)
        })

        # Sign and send transaction
        signed_tx = w3.eth.account.sign_transaction(tx, PRIVATE_KEY)
        tx_hash = w3.eth.send_raw_transaction(signed_tx.raw_transaction)
        tx_hash_hex = tx_hash.to_0x_hex()
        print(f"Transaction sent: {tx_hash_hex}")

        # Wait for receipt
        tx_receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=600)

        return jsonify({
            'status': 'success',
            'tx_hash': tx_hash_hex,
            'block_number': tx_receipt.blockNumber
        })

    except ValueError as e:
        if 'replacement transaction underpriced' in str(e):
            # Retry with higher gas price
            gas_price = w3.to_wei('50', 'gwei')  # Retry at 50 gwei
            nonce = w3.eth.get_transaction_count(ACCOUNT_ADDRESS, 'pending')
            print(f"Retrying with nonce {nonce} and gasPrice {gas_price}")
            tx['gasPrice'] = gas_price
            tx['nonce'] = nonce
            signed_tx = w3.eth.account.sign_transaction(tx, PRIVATE_KEY)
            tx_hash = w3.eth.send_raw_transaction(signed_tx.raw_transaction)
            tx_hash_hex = tx_hash.to_0x_hex()
            print(f"Retry transaction sent: {tx_hash_hex}")
            tx_receipt = w3.eth.wait_for_transaction_receipt(tx_hash, timeout=600)
            return jsonify({
                'status': 'success',
                'tx_hash': tx_hash_hex,
                'block_number': tx_receipt.blockNumber
            })
        else:
            return jsonify({'error': str(e)}), 500
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def adjust_breakdown(breakdown, total):
    current_sum = sum(breakdown.values())
    if current_sum == 0:
        return breakdown
    adjustment = total / current_sum
    adjusted = {k: round(v * adjustment, 2) for k, v in breakdown.items()}
    diff = total - sum(adjusted.values())
    if diff != 0:
        largest_category = max(adjusted, key=adjusted.get)
        adjusted[largest_category] += round(diff, 2)
    return adjusted

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5000)