'use client';

import { useState, useEffect, useCallback } from 'react';
import { Client, Wallet } from 'xrpl';
import XRPLWalletManager from './XRPLWalletManager';
import XRPLPayment from './XRPLPayment';
import XRPLTransactionHistory from './XRPLTransactionHistory';
import XRPLFaucet from './XRPLFaucet';
import { connectToXRPL, disconnectFromXRPL, getXRPBalance, restoreWallet } from '@/lib/xrplUtils';

export default function XRPLDashboard() {
  const [activeTab, setActiveTab] = useState('wallet');
  const [client, setClient] = useState<Client | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [balance, setBalance] = useState('0');

  // XRPL 자동 연결 및 관리자 지갑 설정
  useEffect(() => {
    const autoConnect = async () => {
      try {
        console.log('Auto-connecting to XRPL...');
        const xrplClient = await connectToXRPL();
        setClient(xrplClient);
        setIsConnected(true);
        console.log('XRPL auto-connected successfully');

        // 환경변수에서 관리자 지갑 정보 가져오기
        const adminSeed = process.env.NEXT_PUBLIC_ADMIN_SEED;
        if (adminSeed) {
          try {
            const adminWallet = restoreWallet(adminSeed);
            setWallet(adminWallet);
            console.log('Admin wallet loaded from environment variables');
            console.log('Admin address:', adminWallet.address);
            
            // 관리자 지갑 잔액 조회
            setTimeout(() => {
              checkBalance();
            }, 1000);
          } catch (error) {
            console.error('Failed to load admin wallet:', error);
          }
        }
      } catch (error) {
        console.error('XRPL auto-connect failed:', error);
        setIsConnected(false);
        
        // 연결 실패 시 5초 후 재시도
        setTimeout(() => {
          autoConnect();
        }, 5000);
      }
    };

    // 컴포넌트 마운트 시 자동 연결
    autoConnect();

    // 컴포넌트 언마운트 시 연결 해제
    return () => {
      if (client) {
        disconnectFromXRPL(client);
      }
    };
  }, []);

  const checkBalance = useCallback(async () => {
    if (wallet && isConnected) {
      try {
        const currentBalance = await getXRPBalance(client!, wallet.address);
        setBalance(currentBalance);
      } catch (error) {
        console.error('Failed to fetch balance:', error);
        setBalance('0');
      }
    }
  }, [wallet, isConnected, client]);

  useEffect(() => {
    if (wallet && isConnected) {
      checkBalance();
      const interval = setInterval(checkBalance, 10000); // 10초마다 잔액 갱신
      return () => clearInterval(interval);
    }
  }, [wallet, isConnected, checkBalance]);

  const tabs = [
    { id: 'wallet', label: '지갑 관리', component: XRPLWalletManager },
    { id: 'payment', label: '결제', component: XRPLPayment },
    { id: 'history', label: '거래 내역', component: XRPLTransactionHistory },
    { id: 'faucet', label: 'Faucet', component: XRPLFaucet },
  ];

  const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component;

  return (
    <div className="p-3 space-y-3">
      {/* 연결 상태 표시 */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm font-medium text-gray-900">
              XRPL {isConnected ? '연결됨' : '연결 중...'}
            </span>
          </div>
          {isConnected && (
            <span className="text-xs text-gray-600">
              Devnet 연결됨
            </span>
          )}
        </div>
      </div>

      {/* 상단 탭 네비게이션 */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === tab.id
                  ? 'border-teal-500 text-teal-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* 활성 컴포넌트 렌더링 */}
      {ActiveComponent && (
        <ActiveComponent
          client={client}
          setClient={setClient}
          wallet={wallet}
          setWallet={setWallet}
          isConnected={isConnected}
          setIsConnected={setIsConnected}
          balance={balance}
          setBalance={setBalance}
          checkBalance={checkBalance}
        />
      )}
    </div>
  );
}
