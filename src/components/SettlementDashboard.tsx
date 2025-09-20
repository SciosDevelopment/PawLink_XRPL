'use client';

import { useState, useRef, useEffect } from 'react';
import PremiumSettlementPopup from './PremiumSettlementPopup';
import { cancelEscrow, connectToXRPL, createEscrow, createEscrowCondition, createEscrowFulfillment, disconnectFromXRPL, enableTrustLineLocking, finishEscrow, KRW_IOU_ADDRESS, restoreWallet } from '@/lib/xrplUtils';
import { Client, Wallet } from 'xrpl';

interface SettlementDashboardProps {
  totalPayments?: number;
  totalRefunds?: number;
  paymentCount?: number;
  refundCount?: number;
  settledAmount?: number;
  basicSettledAmount?: number;
  onSettlementComplete?: (premiumAmount: number, basicAmount: number) => void;
}

export default function SettlementDashboard({ 
  totalPayments = 0, 
  totalRefunds = 0,
  paymentCount = 0,
  refundCount = 0,
  settledAmount = 0,
  basicSettledAmount = 0,
  onSettlementComplete
}: SettlementDashboardProps) {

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

  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const [settlementStatus, setSettlementStatus] = useState<'idle' | 'processing' | 'completed'>('idle');
  const settlementTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 결제 시뮬레이션 매출 - 환불 시뮬레이션 환불 (기본 매출 0원으로 초기화)
  const totalRevenue = totalPayments - totalRefunds;
  const totalTransactionCount = paymentCount + refundCount;
  
  // 수수료 계산 (결제 수수료 1.8% + 판매 수수료 4% = 5.8%)
  const totalFeeRate = 0.058;
  const totalFees = totalRevenue * totalFeeRate;
  const netSettlement = totalRevenue - totalFees;
  
  // 프리미엄 정산 수수료 (3%)
  const premiumFeeRate = 0.03;
  const premiumFees = totalRevenue * premiumFeeRate;
  const premiumSettlement = totalRevenue - premiumFees;
  
  // 정산 가능한 금액 (정산 완료된 금액을 제외한 나머지)
  const availableSettlement = Math.max(0, premiumSettlement - settledAmount);
  const availableBasicSettlement = Math.max(0, netSettlement - basicSettledAmount);

  const handlePremiumSettlement = () => {
    setIsPopupOpen(true);
  };

  const closePopup = () => {
    setIsPopupOpen(false);
  };

  const handleSettlement = async () => {
    // 정산 진행중 상태로 변경
    setSettlementStatus('processing');
    let isCreate = false
    let sequence = 0
    try {
      if (client && wallet && availableSettlement > 0) {
        // KRW IOU 발행자 지갑 로드
        const krwSeed = process.env.NEXT_PUBLIC_KRW_IOU_SEED;
        if (!krwSeed) {
          throw new Error('KRW IOU SEED not found');
        }
        
        const krwWallet = restoreWallet(krwSeed);
        // KRW IOU 발행자 계정에 TrustLine Locking 활성화
        await enableTrustLineLocking(client, krwWallet);
        
        // 에스크로 생성 (KRW IOU 발행자가 Admin 계정으로)
        const result = await createEscrow(
          client, 
          wallet, // KRW IOU 발행자 지갑 사용
          krwWallet.address, // Admin 계정으로 에스크로 생성
          Math.floor(availableSettlement).toString()
        );

        isCreate = result ? true : false
        sequence = result.Sequence
      }
    } catch (error) {
      console.error('에스크로 생성 실패:', error);
      // 에러가 발생해도 정산은 계속 진행
    }
    
    // 기존 타이머가 있다면 취소
    if (settlementTimeoutRef.current) {
      clearTimeout(settlementTimeoutRef.current);
    }
    
    // 10초 후 정산 완료로 변경
    settlementTimeoutRef.current = setTimeout(async () => {
      setSettlementStatus('completed');

      // 정산 완료 시 상위 컴포넌트에 정산 완료된 금액 전달 + 에스크로 완료
      if (onSettlementComplete) {
        onSettlementComplete(availableSettlement, availableBasicSettlement);
        if(isCreate && client && wallet) {
          await finishEscrow(client, wallet, wallet.address, sequence);
        }  
      }
    }, 10000);
    
    // 팝업 닫기
    setIsPopupOpen(false);
  };

  return (
    <div className="p-3 space-y-3">
      {/* 상단 탭 네비게이션 */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-6">
          {['대시보드', '주문관리', '상품', '교환/반품', '쿠폰', '정산'].map((tab, index) => (
            <button
              key={tab}
              className={`pb-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                tab === '정산'
                  ? 'text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
              style={tab === '정산' ? { borderBottomColor: '#1F8AFC', color: '#1F8AFC' } : {}}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      {/* 정산 개요 섹션 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <h2 className="text-lg font-semibold text-gray-900">정산</h2>
            {settlementStatus === 'processing' && (
              <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full">
                정산 진행중
              </span>
            )}
            {settlementStatus === 'completed' && (
              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                정산 완료
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">총 매출</span>
            <span className="text-sm font-semibold text-gray-900">
              {totalRevenue.toLocaleString()}원
            </span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">기간</span>
            <span className="text-sm font-semibold text-gray-900">2025.06.01 ~ 2025.08.30</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">정산 계좌</span>
            <span className="text-sm font-semibold text-gray-900">하나은행 13040238901</span>
          </div>
        </div>
        
        <div className="grid grid-cols-3 gap-4 mt-4">
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">결제 수수료</span>
            <span className="text-sm font-semibold text-gray-900">1.8%</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">판매 수수료</span>
            <span className="text-sm font-semibold text-gray-900">4%</span>
          </div>
          <div className="flex justify-between items-center py-2 border-b border-gray-100">
            <span className="text-sm text-gray-600">지급일</span>
            <span className="text-sm font-semibold text-gray-900">주 정산 (구매확정일 D+7 영업일)</span>
          </div>
        </div>
      </div>

      {/* 기본 정산 섹션 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-3">기본 정산</h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
            <div className="text-sm font-semibold text-gray-900 mb-1">{totalTransactionCount}</div>
            <div className="text-sm text-gray-600">거래 건수</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
            <div className="text-sm font-semibold text-gray-900 mb-1">2025.09.15</div>
            <div className="text-sm text-gray-600">지급일</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
            <div className="text-sm font-semibold text-gray-900 mb-1">
              {Math.round(availableBasicSettlement).toLocaleString()}원
            </div>
            <div className="text-sm text-gray-600">정산 금액</div>
          </div>
        </div>
      </div>

      {/* 프리미엄 정산 섹션 */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3">
        <h3 className="text-base font-semibold text-gray-900 mb-2">프리미엄 정산</h3>
        
        <div className="bg-gradient-to-r from-teal-50 to-blue-50 rounded-lg p-3 mb-3">
          <div className="mb-2">
            <h4 className="text-sm font-semibold text-gray-900 mb-1">안녕하세요, OOO 펫 동물병원 사장님!</h4>
            <p className="text-gray-700 leading-relaxed text-xs">
              자금은 비즈니스의 혈액과도 같습니다. 포링크는 사장님의 비즈니스가 언제나 활기차게 돌아갈 수 있도록, 
              업계 최초로 '실시간 정산' 시스템, PawLink 프리미엄 정산을 출시합니다!
            </p>
          </div>
          
          <div className="space-y-1 mb-2">
            <div className="flex items-center text-gray-700 text-xs">
              <span className="text-green-500 mr-1">✔</span>
              <span>은행 영업시간과 상관없이 24시간, 주말에도 OK!</span>
            </div>
            <div className="flex items-center text-gray-700 text-xs">
              <span className="text-green-500 mr-1">✔</span>
              <span>갑자기 현금이 필요할 때, 버튼 클릭 한 번으로 OK!</span>
            </div>
            <div className="flex items-center text-gray-700 text-xs">
              <span className="text-green-500 mr-1">✔</span>
              <span>복잡한 서류나 절차 없이, 즉시 OK!</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
          <div className="bg-gray-50 rounded-lg p-2 text-center border border-gray-200">
            <div className="text-xs font-semibold text-gray-900 mb-1">클릭 후 10분내</div>
            <div className="text-xs text-gray-600">지급일</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-2 text-center border border-gray-200">
            <div className="text-xs font-semibold text-gray-900 mb-1">3%</div>
            <div className="text-xs text-gray-600">결제 수수료</div>
          </div>
          <div className="bg-gray-50 rounded-lg p-2 text-center border border-gray-200">
            <div className="text-xs font-semibold text-gray-900 mb-1">
              {Math.round(availableSettlement).toLocaleString()}원
            </div>
            <div className="text-xs text-gray-600">정산 금액</div>
          </div>
        </div>

        <button 
          onClick={handlePremiumSettlement}
          className="w-full text-white font-semibold py-2 px-4 rounded-lg transition-colors text-sm"
          style={{ backgroundColor: '#1F8AFC' }}
          onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
          onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
        >
          프리미엄 정산 처리
        </button>
      </div>

      {/* 팝업 컴포넌트 */}
      <PremiumSettlementPopup 
        isOpen={isPopupOpen} 
        onClose={closePopup} 
        onSettlement={handleSettlement}
        settlementAmount={Math.round(availableSettlement)}
      />
    </div>
  );
}
