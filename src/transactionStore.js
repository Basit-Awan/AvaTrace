const STORAGE_KEY = 'avatrace.transactions.v1';

export function readTransactions() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const transactions = JSON.parse(stored);
    if (!Array.isArray(transactions)) {
      throw new Error('Stored transaction history is not a list.');
    }

    return transactions.filter(
      (transaction) =>
        transaction &&
        typeof transaction.id === 'string' &&
        typeof transaction.txHash === 'string'
    );
  } catch (error) {
    console.error('Unable to read AvaTrace transaction history.', error);
    return [];
  }
}

export function writeTransactions(transactions) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return true;
  } catch (error) {
    console.error('Unable to save AvaTrace transaction history.', error);
    return false;
  }
}
