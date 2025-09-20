'use client';

import { useState, useEffect, useCallback } from 'react';
import { Client, Wallet } from 'xrpl';
import { connectToXRPL, disconnectFromXRPL, generateWallet, restoreWallet, getXRPBalance, fundWalletWithFaucet, issueKRWIOU, issueUSDIOU, setKRWIOUTrustLine, setUSDIOUTrustLine, getAllIOUBalances, checkTrustLineAuthorization, burnKRWIOU, burnUSDIOU, ADMIN_ADDRESS } from '@/lib/xrplUtils';

interface XRPLFaucetProps {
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

export default function XRPLFaucet({
  client,
  setClient,
  wallet,
  setWallet,
  isConnected,
  setIsConnected,
  balance,
  setBalance,
  checkBalance,
}: XRPLFaucetProps) {
  const [loading, setLoading] = useState(false);
  const [faucetStatus, setFaucetStatus] = useState<string | null>(null);
  const [seedInput, setSeedInput] = useState('');
  const [krwAmount, setKrwAmount] = useState('');
  const [usdAmount, setUsdAmount] = useState('');
  const [iouLoading, setIouLoading] = useState(false);
  const [trustKrwAmount, setTrustKrwAmount] = useState('');
  const [trustUsdAmount, setTrustUsdAmount] = useState('');
  const trustIssuer = ADMIN_ADDRESS
  const [trustLoading, setTrustLoading] = useState(false);
  const [iouBalances, setIouBalances] = useState<Array<{currency: string, issuer: string, balance: string}>>([]);
  const [trustLineStatus, setTrustLineStatus] = useState<{
    KRW: { exists: boolean; authorized: boolean; limit: string };
    USD: { exists: boolean; authorized: boolean; limit: string };
  }>({
    KRW: { exists: false, authorized: false, limit: '0' },
    USD: { exists: false, authorized: false, limit: '0' }
  });
  
  // IOU 소각 관련 상태
  const [burnKrwAmount, setBurnKrwAmount] = useState('');
  const [burnUsdAmount, setBurnUsdAmount] = useState('');
  const [burnLoading, setBurnLoading] = useState(false);
  

  const checkIOUBalances = useCallback(async () => {
    if (client && wallet && isConnected) {
      try {
        const balances = await getAllIOUBalances(client, wallet.address);
        setIouBalances(balances);
        
        // TrustLine 승인 상태 확인
        const krwStatus = await checkTrustLineAuthorization(client, wallet.address, 'KRW', ADMIN_ADDRESS);
        const usdStatus = await checkTrustLineAuthorization(client, wallet.address, 'USD', ADMIN_ADDRESS);
        
        setTrustLineStatus({
          KRW: krwStatus,
          USD: usdStatus
        });
      } catch (error) {
        console.error('Failed to fetch IOU balances:', error);
        setIouBalances([]);
      }
    }
  }, [client, wallet, isConnected]);

  // 지갑이 변경되거나 연결 상태가 변경될 때 TrustLine 상태와 잔고 확인
  useEffect(() => {
    if (client && wallet && isConnected) {
      console.log('지갑 또는 연결 상태 변경 - TrustLine 상태 및 잔고 확인');
      checkIOUBalances();
    }
  }, [client, wallet, isConnected, checkIOUBalances]);

  const createWallet = () => {
    try {
      const newWallet = generateWallet();
      setWallet(newWallet);
      setFaucetStatus('새 지갑이 생성되었습니다.');
      checkBalance();
      // TrustLine 상태와 IOU 잔고 확인
      setTimeout(() => {
        checkIOUBalances();
      }, 1000);
    } catch (error: any) {
      console.error('Failed to create wallet:', error);
      setFaucetStatus(`지갑 생성 실패: ${error.message || '알 수 없는 오류'}`);
    }
  };

  const restoreExistingWallet = () => {
    if (!seedInput) {
      alert('시드를 입력해주세요.');
      return;
    }
    try {
      const restoredWallet = restoreWallet(seedInput);
      setWallet(restoredWallet);
      setFaucetStatus('지갑이 복원되었습니다.');
      checkBalance();
      // TrustLine 상태와 IOU 잔고 확인
      setTimeout(() => {
        checkIOUBalances();
      }, 1000);
    } catch (error: any) {
      console.error('Failed to restore wallet:', error);
      setFaucetStatus(`지갑 복원 실패: ${error.message || '알 수 없는 오류'}`);
    }
  };

  const requestFaucet = async () => {
    if (!wallet) {
      alert('먼저 지갑을 생성하거나 복원해주세요.');
      return;
    }

    try {
      setLoading(true);
      setFaucetStatus('요청 중...');
      
      console.log('Requesting faucet for address:', wallet.address);
      const result = await fundWalletWithFaucet(wallet.address);
      
      if (result) {
        setFaucetStatus('성공! 10 XRP가 지급되었습니다.');
        
        // 잔액 업데이트
        setTimeout(() => {
          checkBalance();
          checkIOUBalances();
        }, 3000);
      } else {
        setFaucetStatus('요청 실패. 잠시 후 다시 시도해주세요.');
      }
    } catch (error: any) {
      console.error('Faucet 요청 실패:', error);
      
      // 더 구체적인 에러 메시지 표시
      if (error.message.includes('잘못된 요청')) {
        setFaucetStatus(`에러: ${error.message}`);
      } else if (error.message.includes('요청이 너무 많습니다')) {
        setFaucetStatus('에러: 요청 제한에 도달했습니다. 잠시 후 다시 시도해주세요.');
      } else if (error.message.includes('네트워크')) {
        setFaucetStatus('에러: 네트워크 연결을 확인해주세요.');
      } else {
        setFaucetStatus(`에러: ${error.message || '알 수 없는 오류가 발생했습니다.'}`);
      }
    } finally {
      setLoading(false);
    }
  };


  const handleIssueKRWIOU = async () => {
    if (!client || !wallet || !krwAmount) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    const amount = parseFloat(krwAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('유효한 금액을 입력해주세요.');
      return;
    }

    try {
      setIouLoading(true);
      setFaucetStatus('KRW IOU 발행 중...');
      
      const result = await issueKRWIOU(client, wallet, krwAmount);
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        setFaucetStatus(`KRW IOU 발행 성공! ${amount.toLocaleString()} KRW`);
        setKrwAmount('');
        // IOU 잔액 업데이트
        setTimeout(() => {
          checkIOUBalances();
        }, 2000);
      } else {
        const errorCode = result.result.meta.TransactionResult;
        setFaucetStatus(`KRW IOU 발행 실패. 에러 코드: ${errorCode}`);
      }
    } catch (error: any) {
      console.error('KRW IOU 발행 실패:', error);
      setFaucetStatus(`KRW IOU 발행 실패: ${error.message || '알 수 없는 오류'}`);
    } finally {
      setIouLoading(false);
    }
  };

  const handleIssueUSDIOU = async () => {
    if (!client || !wallet || !usdAmount) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    const amount = parseFloat(usdAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('유효한 금액을 입력해주세요.');
      return;
    }

    try {
      setIouLoading(true);
      setFaucetStatus('USD IOU 발행 중...');
      
      const result = await issueUSDIOU(client, wallet, usdAmount);
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        setFaucetStatus(`USD IOU 발행 성공! ${amount.toLocaleString()} USD`);
        setUsdAmount('');
        // IOU 잔액 업데이트
        setTimeout(() => {
          checkIOUBalances();
        }, 2000);
      } else {
        const errorCode = result.result.meta.TransactionResult;
        setFaucetStatus(`USD IOU 발행 실패. 에러 코드: ${errorCode}`);
      }
    } catch (error: any) {
      console.error('USD IOU 발행 실패:', error);
      setFaucetStatus(`USD IOU 발행 실패: ${error.message || '알 수 없는 오류'}`);
    } finally {
      setIouLoading(false);
    }
  };

  const handleSetKRWTrustLine = async () => {
    if (!client || !wallet || !trustKrwAmount || !trustIssuer) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    const amount = parseFloat(trustKrwAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('유효한 금액을 입력해주세요.');
      return;
    }

    // 발행자 주소 형식 검증
    if (!trustIssuer.startsWith('r') || trustIssuer.length < 25) {
      alert('올바른 XRPL 주소를 입력해주세요. (r로 시작하는 주소)');
      return;
    }

    try {
      setTrustLoading(true);
      setFaucetStatus('KRW TrustLine 설정 중...');
      
      const result = await setKRWIOUTrustLine(client, wallet);
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        setFaucetStatus(`KRW TrustLine 설정 성공!`);
        setTrustKrwAmount('');
        // IOU 잔액 업데이트
        setTimeout(() => {
          checkIOUBalances();
        }, 2000);
      } else {
        const errorCode = result.result.meta.TransactionResult;
        setFaucetStatus(`KRW TrustLine 설정 실패. 에러 코드: ${errorCode}`);
      }
    } catch (error: any) {
      console.error('KRW TrustLine 설정 실패:', error);
      setFaucetStatus(`KRW TrustLine 설정 실패: ${error.message || '알 수 없는 오류'}`);
    } finally {
      setTrustLoading(false);
    }
  };

  const handleSetUSDTrustLine = async () => {
    if (!client || !wallet || !trustUsdAmount || !trustIssuer) {
      alert('모든 필드를 입력해주세요.');
      return;
    }

    const amount = parseFloat(trustUsdAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('유효한 금액을 입력해주세요.');
      return;
    }

    // 발행자 주소 형식 검증
    if (!trustIssuer.startsWith('r') || trustIssuer.length < 25) {
      alert('올바른 XRPL 주소를 입력해주세요. (r로 시작하는 주소)');
      return;
    }

    try {
      setTrustLoading(true);
      setFaucetStatus('USD TrustLine 설정 중...');
      
      const result = await setUSDIOUTrustLine(client, wallet);
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        setFaucetStatus(`USD TrustLine 설정 성공!`);
        setTrustUsdAmount('');
        // IOU 잔액 업데이트
        setTimeout(() => {
          checkIOUBalances();
        }, 2000);
      } else {
        const errorCode = result.result.meta.TransactionResult;
        setFaucetStatus(`USD TrustLine 설정 실패. 에러 코드: ${errorCode}`);
      }
    } catch (error: any) {
      console.error('USD TrustLine 설정 실패:', error);
      setFaucetStatus(`USD TrustLine 설정 실패: ${error.message || '알 수 없는 오류'}`);
    } finally {
      setTrustLoading(false);
    }
  };

  // IOU 소각 처리
  const handleBurnIOU = async (currency: string, amount: string) => {
    if (!client || !wallet) {
      alert('XRPL에 연결되어 있지 않거나 지갑이 없습니다.');
      return;
    }

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      alert('유효한 소각 금액을 입력해주세요.');
      return;
    }

    try {
      setBurnLoading(true);
      setFaucetStatus(`${currency} IOU 소각 중...`);
      
      let result;
      if (currency === 'KRW') {
        result = await burnKRWIOU(client, wallet, amount);
        setBurnKrwAmount('');
      } else {
        result = await burnUSDIOU(client, wallet, amount);
        setBurnUsdAmount('');
      }
      
      if (result.result.meta.TransactionResult === 'tesSUCCESS') {
        setFaucetStatus(`${currency} IOU 소각 성공!`);
        setTimeout(() => {
          checkIOUBalances();
        }, 2000);
      } else {
        setFaucetStatus(`${currency} IOU 소각 실패`);
      }
    } catch (error: any) {
      console.error('IOU 소각 실패:', error);
      setFaucetStatus(`${currency} IOU 소각 실패: ${error.message || '알 수 없는 오류'}`);
    } finally {
      setBurnLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-3">💧 Faucet</h3>
      
      {/* 연결 상태 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-2">XRPL 연결</h4>
        <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3 mb-2">
          <span className="text-sm text-gray-600">상태:</span>
          <span className={`text-sm font-medium ${isConnected ? 'text-green-600' : 'text-red-600'}`}>
            {isConnected ? '연결됨' : '연결 끊김'}
          </span>
        </div>
      </div>

      {/* 지갑 관리 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-2">지갑 관리</h4>
        
        <div className="space-y-2">
          <button
            onClick={createWallet}
            className="w-full text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
            style={{ backgroundColor: '#1F8AFC' }}
            onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
            onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
          >
            새 지갑 생성
          </button>
          
          <div className="flex space-x-2">
            <input
              type="text"
              placeholder="시드 입력"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              className="flex-1 bg-gray-100 px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={restoreExistingWallet}
              className="text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
              onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
            >
              지갑 복원
            </button>
          </div>
        </div>
        
        {wallet && (
          <div className="mt-3 space-y-2">
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-xs text-gray-600 mb-1">지갑 주소</div>
              <div className="text-sm font-mono text-gray-900 break-all">{wallet.address}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="text-xs text-gray-600 mb-1">지갑 시드</div>
              <div className="text-sm font-mono text-gray-900 break-all">{wallet.seed}</div>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 flex justify-between items-center">
              <span className="text-xs text-gray-600">잔액:</span>
              <span className="text-sm font-semibold text-gray-900">{parseFloat(balance).toFixed(6)} XRP</span>
            </div>
            
            {/* IOU 잔액 표시 */}
            {iouBalances.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-3">
                <div className="text-xs text-gray-600 mb-2">IOU 잔액:</div>
                <div className="space-y-1">
                  {iouBalances.map((iou, index) => (
                    <div key={index} className="flex justify-between items-center text-xs">
                      <span className="text-gray-700">{iou.currency}</span>
                      <span className="font-semibold text-gray-900">
                        {parseFloat(iou.balance).toFixed(6)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
          </div>
        )}
      </div>

      {faucetStatus && (
        <div className={`mb-4 p-3 rounded-lg text-sm ${
          faucetStatus.includes('성공') ? 'bg-green-100 text-green-800' : 
          faucetStatus.includes('실패') || faucetStatus.includes('에러') ? 'bg-red-100 text-red-800' : 
          'bg-blue-100 text-blue-800'
        }`}>
          {faucetStatus}
        </div>
      )}

      {/* Faucet 요청 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-2">Faucet 요청</h4>
        
        <div className="bg-blue-50 rounded-lg p-3 mb-3">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-blue-600">💧</span>
            <span className="text-sm font-medium text-blue-900">테스트넷 Faucet</span>
          </div>
          <p className="text-xs text-blue-700">
            테스트넷에서 무료로 10 XRP를 받을 수 있습니다. (시간 제한 없음)
          </p>
        </div>

        <button
          onClick={requestFaucet}
          disabled={!isConnected || !wallet || loading}
          className="w-full disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          style={{ backgroundColor: '#1F8AFC' }}
          onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
          onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
        >
          {loading ? '요청 중...' : '10 XRP 요청'}
        </button>
      </div>

      {/* IOU 발행 섹션 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">IOU 발행 (1:1 매칭)</h4>
        
        <div className="bg-purple-50 rounded-lg p-3 mb-3">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-purple-600">💎</span>
            <span className="text-sm font-medium text-purple-900">IOU 발행</span>
          </div>
          <p className="text-xs text-purple-700">
            KRW와 USD IOU를 1:1 비율로 발행할 수 있습니다. (발행자: 본인 지갑)
          </p>
        </div>

        <div className="space-y-3">
          {/* KRW IOU 발행 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="KRW 금액"
              value={krwAmount}
              onChange={(e) => setKrwAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              disabled={iouLoading}
            />
            <button
              onClick={handleIssueKRWIOU}
              disabled={!isConnected || !wallet || iouLoading || !krwAmount}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {iouLoading ? '발행 중...' : 'KRW 발행'}
            </button>
          </div>

          {/* USD IOU 발행 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="USD 금액"
              value={usdAmount}
              onChange={(e) => setUsdAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              disabled={iouLoading}
            />
            <button
              onClick={handleIssueUSDIOU}
              disabled={!isConnected || !wallet || iouLoading || !usdAmount}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {iouLoading ? '발행 중...' : 'USD 발행'}
            </button>
          </div>
        </div>

        <div className="mt-3 p-2 bg-yellow-50 rounded-lg border border-yellow-200">
          <p className="text-xs text-yellow-800">
            ⚠️ IOU는 테스트넷에서만 유효하며, 실제 가치를 가지지 않습니다.
          </p>
        </div>
      </div>


      {/* IOU 소각 섹션 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">IOU 소각</h4>
        
        <div className="bg-red-50 rounded-lg p-3 mb-3">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-red-600">🔥</span>
            <span className="text-sm font-medium text-red-900">IOU 소각</span>
          </div>
          <p className="text-xs text-red-700">
            보유한 IOU를 소각하여 영구적으로 제거할 수 있습니다. 소각된 IOU는 복구할 수 없습니다.
          </p>
        </div>

        <div className="space-y-3">
          {/* KRW IOU 소각 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="KRW 소각 금액"
              value={burnKrwAmount}
              onChange={(e) => setBurnKrwAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              disabled={burnLoading}
            />
            <button
              onClick={() => handleBurnIOU('KRW', burnKrwAmount)}
              disabled={!isConnected || !wallet || burnLoading || !burnKrwAmount}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {burnLoading ? '소각 중...' : 'KRW 소각'}
            </button>
          </div>

          {/* USD IOU 소각 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="USD 소각 금액"
              value={burnUsdAmount}
              onChange={(e) => setBurnUsdAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              disabled={burnLoading}
            />
            <button
              onClick={() => handleBurnIOU('USD', burnUsdAmount)}
              disabled={!isConnected || !wallet || burnLoading || !burnUsdAmount}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {burnLoading ? '소각 중...' : 'USD 소각'}
            </button>
          </div>
        </div>

        <div className="mt-3 p-2 bg-red-50 rounded-lg border border-red-200">
          <p className="text-xs text-red-800">
            ⚠️ IOU 소각은 되돌릴 수 없는 작업입니다. 신중하게 진행해주세요.
          </p>
        </div>
      </div>

      {/* TrustLine 설정 섹션 */}
      <div className="mb-4">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">TrustLine 설정</h4>
        
        <div className="bg-blue-50 rounded-lg p-3 mb-3">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-blue-600">🔗</span>
            <span className="text-sm font-medium text-blue-900">TrustLine 설정</span>
          </div>
          <p className="text-xs text-blue-700">
            다른 발행자의 IOU를 받기 위해 TrustLine을 설정할 수 있습니다.
          </p>
        </div>

        <div className="space-y-3">
          {/* 발행자 주소 입력 */}
          <div>
            <label className="block text-xs text-gray-600 mb-1">발행자 주소</label>
            <input
              type="text"
              placeholder="r..."
              value={trustIssuer}
              readOnly
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-gray-50"
              disabled={trustLoading}
            />
          </div>

          {/* KRW TrustLine 설정 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="KRW 한도"
              value={trustKrwAmount}
              onChange={(e) => setTrustKrwAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              disabled={trustLoading}
            />
            <button
              onClick={handleSetKRWTrustLine}
              disabled={!isConnected || !wallet || trustLoading || !trustKrwAmount || !trustIssuer}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {trustLoading ? '설정 중...' : 'KRW TrustLine'}
            </button>
          </div>

          {/* USD TrustLine 설정 */}
          <div className="flex space-x-2">
            <input
              type="number"
              placeholder="USD 한도"
              value={trustUsdAmount}
              onChange={(e) => setTrustUsdAmount(e.target.value)}
              min="0.01"
              step="0.01"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              disabled={trustLoading}
            />
            <button
              onClick={handleSetUSDTrustLine}
              disabled={!isConnected || !wallet || trustLoading || !trustUsdAmount || !trustIssuer}
              className="disabled:bg-gray-300 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
              onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
            >
              {trustLoading ? '설정 중...' : 'USD TrustLine'}
            </button>
          </div>
        </div>

        <div className="mt-3 p-2 bg-green-50 rounded-lg border border-green-200">
          <p className="text-xs text-green-800">
            💡 TrustLine을 설정하면 해당 발행자의 IOU를 받을 수 있습니다.
          </p>
        </div>
      </div>
    </div>
  );
}