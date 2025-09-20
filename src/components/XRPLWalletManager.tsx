'use client';

import { useState } from 'react';
import { generateWallet, restoreWallet } from '@/lib/xrplUtils';
import { Client, Wallet } from 'xrpl';

interface XRPLWalletManagerProps {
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

export default function XRPLWalletManager({
  client,
  setClient,
  wallet,
  setWallet,
  isConnected,
  setIsConnected,
  balance,
  setBalance,
  checkBalance,
}: XRPLWalletManagerProps) {
  const [seed, setSeed] = useState('');
  const [loading, setLoading] = useState(false);

  const createWallet = () => {
    try {
      const newWallet = generateWallet();
      setWallet(newWallet);
      setSeed(newWallet.seed || '');
      checkBalance();
    } catch (error) {
      console.error('지갑 생성 실패:', error);
      alert('지갑 생성에 실패했습니다.');
    }
  };

  const restoreWalletFromSeed = () => {
    if (seed.trim()) {
      try {
        const restoredWallet = restoreWallet(seed);
        setWallet(restoredWallet);
        checkBalance();
      } catch (error) {
        console.error('지갑 복원 실패:', error);
        alert('잘못된 시드입니다.');
      }
    } else {
      alert('시드를 입력해주세요.');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('클립보드에 복사되었습니다.');
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">XRPL 지갑 관리</h3>
      
      {/* 연결 상태 */}
      <div className="mb-4">
        <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
          <span className="text-sm text-gray-600">XRPL 연결 상태:</span>
          <span className={`text-sm font-medium ${isConnected ? 'text-green-600' : 'text-red-600'}`}>
            {isConnected ? '연결됨' : '연결 끊김'}
          </span>
        </div>
      </div>

      {/* 관리자 지갑 정보 */}
      {wallet && (
        <div className="mb-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex items-center space-x-2 mb-2">
              <span className="text-blue-600">👑</span>
              <span className="text-sm font-semibold text-blue-900">관리자 지갑</span>
            </div>
            <div className="text-xs text-blue-700">
              환경변수에서 자동으로 로드된 관리자 지갑입니다.
            </div>
          </div>
        </div>
      )}

      {/* 지갑 생성/복원 */}
      {!wallet && (
        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">지갑 생성</h4>
            <button
              onClick={createWallet}
              className="w-full text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
              onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
            >
              새 지갑 생성
            </button>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-gray-900 mb-2">지갑 복원</h4>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="시드 입력"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={restoreWalletFromSeed}
                className="w-full text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ backgroundColor: '#1F8AFC' }}
                onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
                onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
              >
                지갑 복원
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 지갑 정보 */}
      {wallet && (
        <div className="mt-6 space-y-3">
          <h4 className="text-sm font-semibold text-gray-900">지갑 정보</h4>
          
          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-xs text-gray-600 mb-1">지갑 주소</div>
            <div className="text-sm font-mono text-gray-900 break-all mb-2">{wallet.address}</div>
            <button
              onClick={() => copyToClipboard(wallet.address)}
              className="text-xs text-blue-600 hover:text-blue-800"
            >
              주소 복사
            </button>
          </div>

          <div className="bg-gray-50 rounded-lg p-3">
            <div className="text-xs text-gray-600 mb-1">지갑 시드</div>
            <div className="text-sm font-mono text-gray-900 break-all mb-2">{wallet.seed}</div>
            <button
              onClick={() => copyToClipboard(wallet.seed || '')}
              className="text-xs text-blue-600 hover:text-blue-800"
            >
              시드 복사
            </button>
          </div>

          <div className="bg-gray-50 rounded-lg p-3">
            <div className="flex justify-between items-center">
              <span className="text-xs text-gray-600">XRP 잔액:</span>
              <span className="text-sm font-semibold text-gray-900">{parseFloat(balance).toFixed(6)} XRP</span>
            </div>
            <button
              onClick={checkBalance}
              className="mt-2 text-xs text-blue-600 hover:text-blue-800"
            >
              잔액 새로고침
            </button>
          </div>
        </div>
      )}
    </div>
  );
}