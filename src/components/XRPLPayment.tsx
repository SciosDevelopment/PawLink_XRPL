'use client';

import { useState } from 'react';
import { sendXRP } from '@/lib/xrplUtils';
import { Client, Wallet } from 'xrpl';

interface XRPLPaymentProps {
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

export default function XRPLPayment({
  client,
  setClient,
  wallet,
  setWallet,
  isConnected,
  setIsConnected,
  balance,
  setBalance,
  checkBalance,
}: XRPLPaymentProps) {
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const sendPayment = async () => {
    if (!client || !wallet || !recipient || !amount) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    // 금액 검증
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('유효한 금액을 입력해주세요.');
      return;
    }

    if (amountNum < 0.000001) {
      alert('최소 전송 금액은 0.000001 XRP입니다.');
      return;
    }

    // 주소 형식 검증 (XRPL 주소는 'r'로 시작)
    if (!recipient.startsWith('r') || recipient.length < 25) {
      alert('올바른 XRPL 주소를 입력해주세요. (r로 시작하는 주소)');
      return;
    }

    try {
      setLoading(true);
      console.log(`Sending ${amount} XRP to ${recipient}`);
      
      const result = await sendXRP(client, wallet, recipient, amount);
      
      console.log('Payment result:', result);
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        alert('전송이 성공적으로 완료되었습니다!');
        setRecipient('');
        setAmount('');
        // 잔액 새로고침
        setTimeout(() => {
          checkBalance();
        }, 2000);
      } else {
        const errorCode = result.result.meta.TransactionResult;
        alert(`전송에 실패했습니다. 에러 코드: ${errorCode}`);
      }
    } catch (error: any) {
      console.error('전송 실패:', error);
      
      // 구체적인 에러 메시지 표시
      if (error.message.includes('유효하지 않은 금액')) {
        alert('에러: 유효하지 않은 금액입니다.');
      } else if (error.message.includes('최소 전송 금액')) {
        alert('에러: 최소 전송 금액은 0.000001 XRP입니다.');
      } else if (error.message.includes('insufficient funds')) {
        alert('에러: 잔액이 부족합니다.');
      } else if (error.message.includes('invalid account')) {
        alert('에러: 유효하지 않은 계정 주소입니다.');
      } else {
        alert(`전송 중 오류가 발생했습니다: ${error.message || '알 수 없는 오류'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">XRPL 결제</h3>
      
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

      {/* 결제 폼 */}
      <div className="space-y-4">
        <h4 className="text-sm font-semibold text-gray-900">XRP 전송</h4>
        
        <div className="space-y-3">
          <div>
            <label className="block text-sm text-gray-600 mb-1">받는 주소</label>
            <input
              type="text"
              placeholder="r..."
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm text-gray-600 mb-1">금액 (XRP)</label>
            <input
              type="number"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              step="0.000001"
              min="0.000001"
              max="1000000"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">최소: 0.000001 XRP, 최대: 1,000,000 XRP</p>
          </div>
        </div>
      </div>

      {/* 전송 버튼 */}
      <button
        onClick={sendPayment}
        disabled={!isConnected || !wallet || loading}
        className="w-full mt-4 disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
        style={{ backgroundColor: '#1F8AFC' }}
        onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
        onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
      >
        {loading ? '전송 중...' : 'XRP 전송'}
      </button>

      {/* 안내 메시지 */}
      {!wallet && (
        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            💡 먼저 지갑 관리 탭에서 지갑을 생성하거나 복원해주세요.
          </p>
        </div>
      )}
    </div>
  );
}