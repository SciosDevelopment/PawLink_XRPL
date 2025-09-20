'use client';

import {ADMIN_ADDRESS, connectToXRPL, createIssueKRWIOUTransaction, disconnectFromXRPL, getSequence, issueIOU, KRW_IOU_ADDRESS, restoreWallet } from '@/lib/xrplUtils';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Client, Wallet } from 'xrpl';

interface PaymentSimulationProps {
  onPaymentSuccess?: (amount: number) => void;
}

export default function PaymentSimulation({ onPaymentSuccess }: PaymentSimulationProps) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentHistory, setPaymentHistory] = useState<Array<{id: number, amount: number, timestamp: Date, status: 'success' | 'failed'}>>([]);
  
  // 배치 처리 관련 상태
  const [pendingPayments, setPendingPayments] = useState<Array<{id: number, amount: number, timestamp: Date}>>([]);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const batchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingPaymentsRef = useRef<Array<{id: number, amount: number, timestamp: Date}>>([]);

  const [client, setClient] = useState<Client | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [isConnected, setIsConnected] = useState(false);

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

  // 배치 처리 함수

  const makeBatchTransaction = async (rawTransactions:any[], seq:any)=> {
    const tx: any = {
      TransactionType: "Batch",
      Account: KRW_IOU_ADDRESS,
      Flags: 0x00080000, // Independent
      RawTransactions: [...rawTransactions.map(r => ({ RawTransaction: r }))],
      Sequence: seq
    }
    return tx
  }
  const processBatchPayments = useCallback(async () => {
    const currentPendingPayments = pendingPaymentsRef.current;
    if (currentPendingPayments.length === 0 || isBatchProcessing) return;
    
    setIsBatchProcessing(true);
    console.log(`배치 결제 처리 시작: ${currentPendingPayments.length}개 결제`);
    
    // 배치 결제 시뮬레이션 (1초 대기)
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 모든 대기 중인 결제를 처리
    const processedPayments = currentPendingPayments.map(payment => ({
      ...payment,
      status: Math.random() > 0 ? 'success' as const : 'failed' as const
    }));
    console.log('processedPayments', processedPayments)
    
    // 성공한 결제들에 대해 IOU 트랜잭션 생성 및 저장
    const successPayments = processedPayments.filter(p => p.status === 'success')
    console.log('successPayments', successPayments)
    let newIouTransactions = []
    if(successPayments.length > 0 && client && wallet) {
      const krwSeed = process.env.NEXT_PUBLIC_KRW_IOU_SEED
      const krwWallet = Wallet.fromSeed(krwSeed || '')
      if(krwWallet === null) { throw new Error('Failed to sign transaction') }

      const seq = await getSequence(client, krwWallet)
      newIouTransactions = await Promise.all(successPayments.map((payment, index) => createIssueKRWIOUTransaction(payment.amount, seq, index)))

      if(newIouTransactions.length > 1) {
        const batchTx = await makeBatchTransaction(newIouTransactions, seq)
        const prepared = await client.autofill(batchTx)
        const signed = krwWallet.sign(prepared)
        const result = await client.submitAndWait(signed.tx_blob)
      } else if(newIouTransactions.length === 1) {
        const result = await issueIOU(client, wallet, 'KRW', newIouTransactions[0].Amount.value, KRW_IOU_ADDRESS)
      }
    }

    // 결제 내역에 추가 : result에서 성공한 결제들의 총액을 부모 컴포넌트에 전달
    setPaymentHistory(prev => [...processedPayments, ...prev.slice(0, 10 - processedPayments.length)]);
    
    
    // 성공한 결제들의 총액을 부모 컴포넌트에 전달
    const totalSuccessAmount = processedPayments
      .filter(p => p.status === 'success')
      .reduce((sum, p) => sum + p.amount, 0);
    
    if (totalSuccessAmount > 0 && onPaymentSuccess) {
      onPaymentSuccess(totalSuccessAmount);
    }
    
    // 대기 중인 결제 초기화
    setPendingPayments([]);
    pendingPaymentsRef.current = [];
    setIsBatchProcessing(false);
    
    console.log(`배치 결제 처리 완료: ${processedPayments.length}개 처리, ${totalSuccessAmount}원 성공`);
  }, [isBatchProcessing, client, wallet, onPaymentSuccess]);

  // 5초 타이머 설정
  const resetBatchTimer = useCallback(() => {
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
    
    batchTimeoutRef.current = setTimeout(() => {
      processBatchPayments();
    }, 5000);
  }, [processBatchPayments]);

  // 5개가 쌓이면 즉시 처리
  useEffect(() => {
    if (pendingPayments.length >= 5) {
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
      }
      processBatchPayments();
    }
  }, [pendingPayments.length, processBatchPayments]);

  const handlePayment = async () => {
    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      alert('유효한 결제 금액을 입력해주세요.');
      return;
    }

    const amount = parseFloat(paymentAmount);
    
    // 최소/최대 금액 검증
    if (amount < 0.01) {
      alert('최소 결제 금액은 0.01원입니다.');
      return;
    }
    
    if (amount > 1000000) {
      alert('최대 결제 금액은 1,000,000원입니다.');
      return;
    }

    // 대기 중인 결제에 추가
    const newPendingPayment = {
      id: Date.now(),
      amount: amount,
      timestamp: new Date()
    };
    
    setPendingPayments(prev => {
      const newPendingPayments = [...prev, newPendingPayment];
      pendingPaymentsRef.current = newPendingPayments;
      console.log(`결제 대기열에 추가: ${amount}원 (총 ${newPendingPayments.length}개 대기 중)`);
      return newPendingPayments;
    });
    
    // 5초 타이머 리셋
    resetBatchTimer();
    
    setPaymentAmount('');
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">💳 결제 시뮬레이션</h3>
      
      {/* 배치 처리 상태 */}
      {(pendingPayments.length > 0 || isBatchProcessing) && (
        <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-blue-600">🔄</span>
              <span className="text-sm font-medium text-blue-900">
                {isBatchProcessing ? '배치 처리 중...' : `대기 중인 결제: ${pendingPayments.length}개`}
              </span>
            </div>
            {pendingPayments.length > 0 && !isBatchProcessing && (
              <div className="text-xs text-blue-700">
                {pendingPayments.length >= 5 ? '즉시 처리' : '5초 후 처리'}
              </div>
            )}
          </div>
        </div>
      )}
      
      
      {/* 결제 폼 */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-black mb-2">
            결제 금액 (원)
          </label>
          <div className="relative">
            <input
              type="number"
              placeholder="0"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              min="1"
              max="1000000"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg text-black"
              disabled={isProcessing}
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-black text-sm">원</span>
            </div>
          </div>
          <p className="text-xs text-black mt-1">
            최소: 1원, 최대: 1,000,000원
          </p>
        </div>

        <button
          onClick={handlePayment}
          disabled={isProcessing || !paymentAmount}
          className="w-full disabled:bg-gray-300 text-white px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center"
          style={{ backgroundColor: '#1F8AFC' }}
          onMouseEnter={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
          onMouseLeave={(e) => !(e.target as HTMLButtonElement).disabled && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
        >
          {isProcessing ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              결제 처리 중...
            </>
          ) : (
            '💳 결제하기'
          )}
        </button>
      </div>

      {/* 결제 내역 */}
      {paymentHistory.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">최근 결제 내역</h4>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {paymentHistory.slice(0, 5).map((payment) => (
              <div
                key={payment.id}
                className={`flex items-center justify-between p-2 rounded-lg text-sm ${
                  payment.status === 'success' 
                    ? 'bg-green-50 border border-green-200' 
                    : 'bg-red-50 border border-red-200'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <span className={`w-2 h-2 rounded-full ${
                    payment.status === 'success' ? 'bg-green-500' : 'bg-red-500'
                  }`}></span>
                  <span className="font-medium text-gray-900">
                    {payment.amount.toLocaleString()}원
                  </span>
                </div>
                <div className="text-xs text-black">
                  {payment.timestamp.toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 안내 메시지 */}
      <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-800">
          💡 이는 시뮬레이션입니다. 실제 결제가 발생하지 않습니다.
        </p>
      </div>
    </div>
  );
}
