'use client';

import {ADMIN_ADDRESS, burnIOU, burnKRWIOU, connectToXRPL, createBurnKRWIOUTransaction, createIssueKRWIOUTransaction, disconnectFromXRPL, getSequence, issueIOU, KRW_IOU_ADDRESS, restoreWallet } from '@/lib/xrplUtils';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Client, Wallet } from 'xrpl';

interface RefundSimulationProps {
  onRefundSuccess?: (amount: number) => void;
}

export default function RefundSimulation({ onRefundSuccess }: RefundSimulationProps) {
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [refundHistory, setRefundHistory] = useState<Array<{id: number, amount: number, reason: string, timestamp: Date, status: 'success' | 'failed' | 'pending'}>>([]);
  
  // 배치 처리 관련 상태
  const [pendingRefunds, setPendingRefunds] = useState<Array<{id: number, amount: number, reason: string, timestamp: Date}>>([]);
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const batchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingRefundsRef = useRef<Array<{id: number, amount: number, reason: string, timestamp: Date}>>([]);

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

  const makeBatchTransaction = async (rawTransactions:any[], seq:any)=> {
    const tx: any = {
      TransactionType: "Batch",
      Account: ADMIN_ADDRESS,
      Flags: 0x00080000, // Independent
      RawTransactions: [...rawTransactions.map(r => ({ RawTransaction: r }))],
      Sequence: seq
    }
    return tx
  }

  // 배치 처리 함수
  const processBatchRefunds = useCallback(async () => {
    const currentPendingRefunds = pendingRefundsRef.current;
    if (currentPendingRefunds.length === 0 || isBatchProcessing) return;
    
    setIsBatchProcessing(true);
    console.log(`배치 환불 처리 시작: ${currentPendingRefunds.length}개 환불`);
    
    // 배치 환불 시뮬레이션 (1초 대기)
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 모든 대기 중인 환불을 처리
    const processedRefunds = currentPendingRefunds.map(refund => {
      const random = Math.random();
      let status: 'success' | 'failed';
      
      if (random > 0.05) { status = 'success'; } else { status = 'failed'; }
      
      return {
        ...refund,
        status
      };
    });
    console.log('processedRefunds', processedRefunds)
    
    // 성공한 환불들에 대해 IOU 트랜잭션 생성 및 저장
    const successRefunds = processedRefunds.filter(r => r.status === 'success')
    console.log('successRefunds', successRefunds)
    let newIouTransactions = []
    if(successRefunds.length > 0 && client && wallet) {
      const seq = await getSequence(client, wallet)
      newIouTransactions = await Promise.all(successRefunds.map((refund, index) => createBurnKRWIOUTransaction(refund.amount, seq, index)))

      if(newIouTransactions.length > 1) {
        const batchTx = await makeBatchTransaction(newIouTransactions, seq)
        const prepared = await client.autofill(batchTx)
        const signed = wallet.sign(prepared)
        const result = await client.submitAndWait(signed.tx_blob)
      } else if(newIouTransactions.length === 1) {
        const result = await burnKRWIOU(client, wallet, newIouTransactions[0].Amount.value)
      }
    }
    
    // 환불 내역에 추가
    setRefundHistory(prev => [...processedRefunds, ...prev.slice(0, 10 - processedRefunds.length)]);
    
    // 성공한 환불들의 총액을 부모 컴포넌트에 전달
    const totalSuccessAmount = processedRefunds
      .filter(r => r.status === 'success')
      .reduce((sum, r) => sum + r.amount, 0);
    
    if (totalSuccessAmount > 0 && onRefundSuccess) {
      onRefundSuccess(totalSuccessAmount);
    }
    
    // 대기 중인 환불 초기화
    setPendingRefunds([]);
    pendingRefundsRef.current = [];
    setIsBatchProcessing(false);
    
    console.log(`배치 환불 처리 완료: ${processedRefunds.length}개 처리, ${totalSuccessAmount}원 성공`);
  }, [isBatchProcessing, client, wallet, onRefundSuccess]);

  // 5초 타이머 설정
  const resetBatchTimer = useCallback(() => {
    if (batchTimeoutRef.current) {
      clearTimeout(batchTimeoutRef.current);
    }
    
    batchTimeoutRef.current = setTimeout(() => {
      processBatchRefunds();
    }, 5000);
  }, [processBatchRefunds]);

  // 5개가 쌓이면 즉시 처리
  useEffect(() => {
    if (pendingRefunds.length >= 5) {
      if (batchTimeoutRef.current) {
        clearTimeout(batchTimeoutRef.current);
      }
      processBatchRefunds();
    }
  }, [pendingRefunds.length, processBatchRefunds]);

  const handleRefund = async () => {
    if (!refundAmount || parseFloat(refundAmount) <= 0) {
      alert('유효한 환불 금액을 입력해주세요.');
      return;
    }

    if (!refundReason.trim()) {
      alert('환불 사유를 입력해주세요.');
      return;
    }

    const amount = parseFloat(refundAmount);
    
    // 최소/최대 금액 검증
    if (amount < 0.01) {
      alert('최소 환불 금액은 0.01원입니다.');
      return;
    }
    
    if (amount > 1000000) {
      alert('최대 환불 금액은 1,000,000원입니다.');
      return;
    }

    // 대기 중인 환불에 추가
    const newPendingRefund = {
      id: Date.now(),
      amount: amount,
      reason: refundReason,
      timestamp: new Date()
    };
    
    setPendingRefunds(prev => {
      const newPendingRefunds = [...prev, newPendingRefund];
      pendingRefundsRef.current = newPendingRefunds;
      console.log(`환불 대기열에 추가: ${amount}원 (총 ${newPendingRefunds.length}개 대기 중)`);
      return newPendingRefunds;
    });
    
    // 5초 타이머 리셋
    resetBatchTimer();
    
    setRefundAmount('');
    setRefundReason('');
  };

  const getStatusColor = (status: 'success' | 'failed' | 'pending') => {
    switch (status) {
      case 'success': return 'bg-green-500';
      case 'failed': return 'bg-red-500';
      case 'pending': return 'bg-yellow-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusText = (status: 'success' | 'failed' | 'pending') => {
    switch (status) {
      case 'success': return '완료';
      case 'failed': return '실패';
      case 'pending': return '대기';
      default: return '알 수 없음';
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">💰 환불 시뮬레이션</h3>
      
      {/* 배치 처리 상태 */}
      {(pendingRefunds.length > 0 || isBatchProcessing) && (
        <div className="mb-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-orange-600">🔄</span>
              <span className="text-sm font-medium text-orange-900">
                {isBatchProcessing ? '배치 처리 중...' : `대기 중인 환불: ${pendingRefunds.length}개`}
              </span>
            </div>
            {pendingRefunds.length > 0 && !isBatchProcessing && (
              <div className="text-xs text-orange-700">
                {pendingRefunds.length >= 5 ? '즉시 처리' : '5초 후 처리'}
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* 환불 폼 */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-black mb-2">
            환불 금액 (원)
          </label>
          <div className="relative">
            <input
              type="number"
              placeholder="0"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              min="0.01"
              max="1000000"
              step="0.01"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-lg text-black"
              disabled={isProcessing}
            />
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
              <span className="text-black text-sm">원</span>
            </div>
          </div>
          <p className="text-xs text-black mt-1">
            최소: 0.01원, 최대: 1,000,000원
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-black mb-2">
            환불 사유
          </label>
          <select
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent text-black"
            disabled={isProcessing}
          >
            <option value="">환불 사유를 선택해주세요</option>
            <option value="상품 불량">상품 불량</option>
            <option value="배송 지연">배송 지연</option>
            <option value="주문 취소">주문 취소</option>
            <option value="상품 불일치">상품 불일치</option>
            <option value="고객 변심">고객 변심</option>
            <option value="기타">기타</option>
          </select>
        </div>

        <button
          onClick={handleRefund}
          disabled={isProcessing || !refundAmount || !refundReason}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center"
        >
          {isProcessing ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              환불 처리 중...
            </>
          ) : (
            '💰 환불하기'
          )}
        </button>
      </div>

      {/* 환불 내역 */}
      {refundHistory.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">최근 환불 내역</h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {refundHistory.slice(0, 5).map((refund) => (
              <div
                key={refund.id}
                className={`p-3 rounded-lg text-sm border ${
                  refund.status === 'success' 
                    ? 'bg-green-50 border-green-200' 
                    : refund.status === 'failed'
                    ? 'bg-red-50 border-red-200'
                    : 'bg-yellow-50 border-yellow-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center space-x-2">
                    <span className={`w-2 h-2 rounded-full ${getStatusColor(refund.status)}`}></span>
                    <span className="font-medium">
                      {refund.amount.toLocaleString()}원
                    </span>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      refund.status === 'success' 
                        ? 'bg-green-100 text-green-800' 
                        : refund.status === 'failed'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {getStatusText(refund.status)}
                    </span>
                  </div>
                  <div className="text-xs text-black">
                    {refund.timestamp.toLocaleTimeString()}
                  </div>
                </div>
                <div className="text-xs text-black">
                  사유: {refund.reason}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 안내 메시지 */}
      <div className="mt-4 p-3 bg-orange-50 border border-orange-200 rounded-lg">
        <p className="text-sm text-orange-800">
          💡 이는 시뮬레이션입니다. 실제 환불이 발생하지 않습니다.
        </p>
      </div>
    </div>
  );
}
