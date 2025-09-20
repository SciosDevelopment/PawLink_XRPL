'use client';

import { useState } from 'react';

interface PremiumSettlementPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSettlement: () => void;
  settlementAmount?: number;
}

export default function PremiumSettlementPopup({ isOpen, onClose, onSettlement, settlementAmount = 0 }: PremiumSettlementPopupProps) {
  const [settlementMethod, setSettlementMethod] = useState('krw'); // 'krw' or 'ripple'

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}>
      <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
        {/* 헤더 */}
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-lg font-bold text-gray-900">프리미엄 정산</h3>
          <button 
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl font-bold"
          >
            ×
          </button>
        </div>
        
        <div className="space-y-5">
          {/* 정산 정보 섹션 */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-gray-900 mb-3">정산 정보</h4>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-sm text-gray-600">사업주 명</span>
              <span className="text-sm font-medium text-gray-900">펫 동물병원</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-100">
              <span className="text-sm text-gray-600">결제 수수료</span>
              <span className="text-sm font-medium text-gray-900">3%</span>
            </div>
          </div>

          {/* 정산 설정 섹션 */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-900">정산 설정</h4>
            
            {/* 정산 방법 선택 */}
            <div className="space-y-2">
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="settlementMethod"
                  value="krw"
                  checked={settlementMethod === 'krw'}
                  onChange={(e) => setSettlementMethod(e.target.value)}
                  className="w-4 h-4 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm text-gray-700">원화로 정산</span>
              </label>
              
              <label className="flex items-center space-x-3 cursor-pointer">
                <input
                  type="radio"
                  name="settlementMethod"
                  value="ripple"
                  checked={settlementMethod === 'ripple'}
                  onChange={(e) => setSettlementMethod(e.target.value)}
                  className="w-4 h-4 text-teal-600 focus:ring-teal-500"
                />
                <span className="text-sm text-gray-700">리플로 정산</span>
              </label>
            </div>

            {/* 원화 정산일 때만 표시되는 정보 */}
            {settlementMethod === 'krw' && (
              <div className="space-y-3">
                {/* 은행 계좌 정보 */}
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-gray-400 rounded"></div>
                    <span className="text-sm text-gray-600">은행 계좌 정보</span>
                  </div>
                  <div className="text-sm font-medium text-gray-900 bg-gray-50 rounded p-2">
                    하나은행 13040238901
                  </div>
                </div>
              </div>
            )}

            {/* 리플 정산일 때만 표시되는 정보 */}
            {settlementMethod === 'ripple' && (
              <div className="space-y-3">
                {/* XRP 환율 정보 */}
                <div className="bg-gray-50 rounded-lg p-3">
                  <div className="text-sm text-gray-600 mb-1">Today 1 XRP</div>
                  <div className="text-sm font-semibold text-gray-900">₩4,189.67</div>
                </div>

                {/* 컨트랙트 주소 */}
                <div className="space-y-1">
                  <div className="text-sm text-gray-600">Contract Address</div>
                  <div className="text-sm font-mono text-gray-900 bg-gray-50 rounded p-2">
                    0x495f...7b5edwjm5ji03rtk9rt
                  </div>
                </div>

                {/* 지갑 주소 */}
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 bg-gray-400 rounded"></div>
                    <span className="text-sm text-gray-600">Wallet Address</span>
                  </div>
                  <div className="text-sm font-mono text-gray-900 bg-gray-50 rounded p-2">
                    0xcb585250f852C6c6bf90434AB21A00f02833a4af
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 요약 정보 */}
          <div className="space-y-2 pt-3 border-t border-gray-200">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">예상 지급일</span>
              <span className="text-sm font-semibold text-gray-900">2025-09-25 17:20까지</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">정산 금액</span>
              <span className="text-sm font-semibold text-gray-900">
                {settlementMethod === 'krw' ? `${settlementAmount.toLocaleString()}원` : `${Math.round(settlementAmount / 4000).toLocaleString()} XRP`}
              </span>
            </div>
          </div>

          {/* 확인 버튼 */}
          <div className="flex justify-end pt-3">
            <button
              onClick={() => {
                alert('프리미엄 정산이 처리되었습니다!');
                onSettlement();
              }}
              className="text-white font-semibold py-2 px-6 rounded-lg transition-colors"
              style={{ backgroundColor: '#1F8AFC' }}
              onMouseEnter={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#0D7AE8'}
              onMouseLeave={(e) => (e.target as HTMLButtonElement).style.backgroundColor = '#1F8AFC'}
            >
              정산하기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
