'use client';

import { useState } from 'react';
import { getTransactionHistory } from '@/lib/xrplUtils';
import { Client, Wallet } from 'xrpl';

interface XRPLTransactionHistoryProps {
  client: Client | null;
  setClient: (client: Client | null) => void;
  wallet: Wallet | null;
  setWallet: (wallet: Wallet | null) => void;
  isConnected: boolean;
  setIsConnected: (isConnected: boolean) => void;
  balance: string;
  setBalance: (balance: string) => void;
  checkBalance: () => Promise<void>;
}

export default function XRPLTransactionHistory({
  client,
  setClient,
  wallet,
  setWallet,
  isConnected,
  setIsConnected,
  balance,
  setBalance,
  checkBalance,
}: XRPLTransactionHistoryProps) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchTransactions = async () => {
    if (!client || !wallet) {
      alert('지갑이 필요합니다.');
      return;
    }

    try {
      setLoading(true);
      const txHistory = await getTransactionHistory(client, wallet.address);
      setTransactions(txHistory);
    } catch (error) {
      console.error('거래 내역 조회 실패:', error);
      alert('거래 내역 조회에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString('ko-KR');
  };

  const formatAmount = (amount: string) => {
    const drops = parseInt(amount);
    return (drops / 1000000).toFixed(6);
  };

  const getTransactionType = (tx: any) => {
    const transaction = tx.tx || tx;
    if (transaction.TransactionType === 'Payment') {
      if (transaction.Account === wallet?.address) {
        return '전송';
      } else {
        return '수신';
      }
    }
    return transaction.TransactionType;
  };

  const getTransactionAmount = (tx: any) => {
    const transaction = tx.tx || tx;
    if (transaction.TransactionType === 'Payment' && transaction.Amount) {
      return formatAmount(transaction.Amount);
    }
    return '-';
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">XRPL 거래 내역</h3>
      
      {/* 연결 상태 */}
      <div className="mb-4">
        <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
          <span className="text-sm text-gray-600">XRPL 연결 상태:</span>
          <span className={`text-sm font-medium ${isConnected ? 'text-green-600' : 'text-red-600'}`}>
            {isConnected ? '연결됨' : '연결 끊김'}
          </span>
        </div>
      </div>

      {/* 지갑 정보 */}
      {wallet && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-2">현재 지갑</h4>
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-xs text-gray-600 mb-1">지갑 주소</div>
            <div className="text-sm font-mono text-gray-900 break-all mb-2">{wallet.address}</div>
            <div className="flex justify-between items-center">
              <span className="text-xs text-gray-600">잔액:</span>
              <span className="text-sm font-semibold text-gray-900">{parseFloat(balance).toFixed(6)} XRP</span>
            </div>
          </div>
        </div>
      )}

      {/* 거래 내역 조회 버튼 */}
      <div className="mb-4">
        <button
          onClick={fetchTransactions}
          disabled={!isConnected || !wallet || loading}
          className="w-full disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          style={{ backgroundColor: '#1F8AFC' }}
          onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
          onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
        >
          {loading ? '조회 중...' : '거래 내역 조회'}
        </button>
      </div>

      {/* 거래 내역 목록 */}
      {transactions.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-gray-900">거래 내역</h4>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {transactions.map((tx, index) => (
              <div key={index} className="bg-gray-50 rounded-lg p-3">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="text-sm font-medium text-gray-900">
                      {getTransactionType(tx)}
                    </div>
                    <div className="text-xs text-gray-600">
                      {formatDate((tx.tx || tx).date)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-gray-900">
                      {getTransactionAmount(tx)} XRP
                    </div>
                    <div className="text-xs text-gray-600">
                      {(tx.tx || tx).hash?.substring(0, 8)}...
                    </div>
                  </div>
                </div>
                
                <div className="text-xs text-gray-600">
                  <div>From: {(tx.tx || tx).Account}</div>
                  {(tx.tx || tx).Destination && (
                    <div>To: {(tx.tx || tx).Destination}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 안내 메시지 */}
      {!wallet && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            💡 먼저 지갑 관리 탭에서 지갑을 생성하거나 복원해주세요.
          </p>
        </div>
      )}

      {transactions.length === 0 && wallet && (
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-sm text-blue-800">
            📋 거래 내역이 없습니다. 위의 버튼을 클릭하여 조회해보세요.
          </p>
        </div>
      )}
    </div>
  );
}