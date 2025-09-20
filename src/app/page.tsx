'use client';

import { useState } from 'react';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';
import SettlementDashboard from '@/components/SettlementDashboard';
import XRPLDashboard from '@/components/XRPLDashboard';
import PaymentSimulation from '@/components/PaymentSimulation';
import RefundSimulation from '@/components/RefundSimulation';

export default function Home() {
  const [activeView, setActiveView] = useState('settlement');
  const [totalPayments, setTotalPayments] = useState(0);
  const [totalRefunds, setTotalRefunds] = useState(0);
  const [paymentCount, setPaymentCount] = useState(0);
  const [refundCount, setRefundCount] = useState(0);
  
  // 정산 완료된 금액 상태 (상위 컴포넌트에서 관리)
  const [settledAmount, setSettledAmount] = useState(0);
  const [basicSettledAmount, setBasicSettledAmount] = useState(0);

  const handlePaymentSuccess = (amount: number) => {
    setTotalPayments(prev => prev + amount);
    setPaymentCount(prev => prev + 1);
  };

  const handleRefundSuccess = (amount: number) => {
    setTotalRefunds(prev => prev + amount);
    setRefundCount(prev => prev + 1);
  };

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      {/* 헤더 - 전체 너비 */}
      <Header />
      
      {/* 메인 콘텐츠 영역 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 사이드바 */}
        <Sidebar />
        
        {/* 대시보드 콘텐츠 */}
        <main className="flex-1 overflow-y-auto">
          {/* 뷰 전환 버튼 */}
          <div className="p-3 border-b border-gray-200">
            <div className="flex space-x-2">
              <button
                onClick={() => setActiveView('settlement')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeView === 'settlement'
                    ? 'text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                style={activeView === 'settlement' ? { backgroundColor: '#1F8AFC' } : {}}
                onMouseEnter={(e) => activeView === 'settlement' && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
                onMouseLeave={(e) => activeView === 'settlement' && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
              >
                정산 대시보드
              </button>
              <button
                onClick={() => setActiveView('xrpl')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeView === 'xrpl'
                    ? 'text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                style={activeView === 'xrpl' ? { backgroundColor: '#1F8AFC' } : {}}
                onMouseEnter={(e) => activeView === 'xrpl' && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
                onMouseLeave={(e) => activeView === 'xrpl' && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
              >
                XRPL 기능
              </button>
              <button
                onClick={() => setActiveView('simulation')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeView === 'simulation'
                    ? 'text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                style={activeView === 'simulation' ? { backgroundColor: '#1F8AFC' } : {}}
                onMouseEnter={(e) => activeView === 'simulation' && ((e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8')}
                onMouseLeave={(e) => activeView === 'simulation' && ((e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC')}
              >
                결제/환불 시뮬레이션
              </button>
            </div>
          </div>

          {/* 활성 뷰 렌더링 */}
          {activeView === 'settlement' && (
            <SettlementDashboard 
              totalPayments={totalPayments}
              totalRefunds={totalRefunds}
              paymentCount={paymentCount}
              refundCount={refundCount}
              settledAmount={settledAmount}
              basicSettledAmount={basicSettledAmount}
              onSettlementComplete={(premiumAmount, basicAmount) => {
                setSettledAmount(prev => prev + premiumAmount);
                setBasicSettledAmount(prev => prev + basicAmount);
              }}
            />
          )}
          {activeView === 'xrpl' && <XRPLDashboard />}
          {activeView === 'simulation' && (
            <div className="p-4 space-y-6">
              {/* 실시간 정산 대시보드 */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">실시간 정산 현황</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {paymentCount + refundCount}
                    </div>
                    <div className="text-sm text-gray-600">거래 건수</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {(totalPayments - totalRefunds).toLocaleString()}원
                    </div>
                    <div className="text-sm text-gray-600">총 매출</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {Math.round((totalPayments - totalRefunds) * 0.942).toLocaleString()}원
                    </div>
                    <div className="text-sm text-gray-600">기본 정산 (5.8% 수수료)</div>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3 text-center border border-gray-200">
                    <div className="text-lg font-bold text-gray-900 mb-1">
                      {Math.round((totalPayments - totalRefunds) * 0.97).toLocaleString()}원
                    </div>
                    <div className="text-sm text-gray-600">프리미엄 정산 (3% 수수료)</div>
                  </div>
                </div>
              </div>

              {/* 시뮬레이션 통계 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">총 결제 금액</h3>
                      <p className="text-2xl font-bold text-green-600">
                        {totalPayments.toLocaleString()}원
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                      <span className="text-2xl">💳</span>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-gray-500">총 환불 금액</h3>
                      <p className="text-2xl font-bold text-orange-600">
                        {totalRefunds.toLocaleString()}원
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                      <span className="text-2xl">💰</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 결제/환불 시뮬레이션 컴포넌트 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PaymentSimulation onPaymentSuccess={handlePaymentSuccess} />
                <RefundSimulation onRefundSuccess={handleRefundSuccess} />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
