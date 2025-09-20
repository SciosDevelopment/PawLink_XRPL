# XRPL Hackathon Project - PawLink

XRPL 기반의 결제 및 정산 시스템을 구현한 Next.js 프로젝트입니다.

## 📁 프로젝트 구조

```
src/
├── app/                    # Next.js App Router
│   ├── layout.tsx         # 루트 레이아웃
│   ├── page.tsx           # 메인 페이지
│   └── globals.css        # 전역 스타일
├── components/            # React 컴포넌트들
│   ├── Header.tsx         # 상단 헤더
│   ├── Sidebar.tsx        # 사이드바 네비게이션
│   ├── SettlementDashboard.tsx    # 정산 대시보드
│   ├── PremiumSettlementPopup.tsx # 프리미엄 정산 팝업
│   ├── PaymentSimulation.tsx      # 결제 시뮬레이션
│   ├── RefundSimulation.tsx       # 환불 시뮬레이션
│   ├── XRPLDashboard.tsx          # XRPL 기능 대시보드
│   ├── XRPLFaucet.tsx             # XRPL 지갑 관리
│   ├── XRPLPayment.tsx            # XRPL 결제
│   ├── XRPLTransactionHistory.tsx # XRPL 거래 내역
│   └── XRPLWalletManager.tsx      # XRPL 지갑 관리자
└── lib/
    └── xrplUtils.ts       # XRPL 유틸리티 함수들
```

## 컴포넌트 상세 설명

### 1. 메인 페이지 (`app/page.tsx`)
- **기능**: 애플리케이션의 메인 진입점
- **특징**:
  - 뷰 전환 (정산 대시보드, XRPL 기능, 결제/환불 시뮬레이션)
  - 결제/환불 데이터 상태 관리
  - 실시간 정산 현황 표시

### 2. 정산 대시보드 (`components/SettlementDashboard.tsx`)
- **기능**: 정산 관련 정보를 표시하고 관리하는 메인 컴포넌트
- **특징**:
  - 기본 정산 및 프리미엄 정산 정보 표시
  - XRPL 에스크로를 이용한 정산 처리
  - 정산 상태 관리 (진행중, 완료)
  - TrustLine Locking 및 에스크로 생성/완료

### 3. 프리미엄 정산 팝업 (`components/PremiumSettlementPopup.tsx`)
- **기능**: 프리미엄 정산 확인 팝업
- **특징**:
  - 정산 금액 표시
  - 정산 확인 및 취소 기능
  - 반투명 오버레이 배경

### 4. 결제 시뮬레이션 (`components/PaymentSimulation.tsx`)
- **기능**: 결제 시뮬레이션 및 배치 처리
- **특징**:
  - 결제 금액 입력 및 처리
  - 5개 단위 또는 5초 후 배치 처리
  - XRPL IOU 발행 트랜잭션 생성
  - 결제 내역 표시

### 5. 환불 시뮬레이션 (`components/RefundSimulation.tsx`)
- **기능**: 환불 시뮬레이션 및 배치 처리
- **특징**:
  - 환불 금액 입력 및 처리
  - 5개 단위 또는 5초 후 배치 처리
  - XRPL IOU 소각 트랜잭션 생성
  - 환불 내역 표시

### 6. XRPL 대시보드 (`components/XRPLDashboard.tsx`)
- **기능**: XRPL 관련 기능들을 모아놓은 대시보드
- **특징**:
  - XRPL 지갑 관리, 결제, 거래 내역 등 기능 접근

### 7. XRPL 지갑 관리 (`components/XRPLFaucet.tsx`)
- **기능**: XRPL 지갑 생성, 복원, 관리
- **특징**:
  - 지갑 생성/복원
  - XRP 잔액 조회
  - IOU 발행 및 TrustLine 설정
  - IOU 소각 기능

### 8. XRPL 결제 (`components/XRPLPayment.tsx`)
- **기능**: XRPL을 이용한 XRP 결제
- **특징**:
  - XRP 전송
  - 수신자 주소 및 금액 입력
  - 거래 결과 표시

### 9. XRPL 거래 내역 (`components/XRPLTransactionHistory.tsx`)
- **기능**: XRPL 거래 내역 조회
- **특징**:
  - 계정의 거래 내역 조회
  - 거래 타입 및 금액 표시
  - 날짜 및 해시 정보

### 10. XRPL 지갑 관리자 (`components/XRPLWalletManager.tsx`)
- **기능**: XRPL 지갑 관리 기능
- **특징**:
  - 지갑 정보 표시
  - 잔액 조회
  - 지갑 관리 기능

## XRPL 유틸리티 (`lib/xrplUtils.ts`)

### 주요 기능들:

#### 1. 연결 관리
- `connectToXRPL()`: XRPL 네트워크 연결
- `disconnectFromXRPL()`: XRPL 네트워크 연결 해제

#### 2. 지갑 관리
- `generateWallet()`: 새 지갑 생성
- `restoreWallet()`: 시드로 지갑 복원
- `getBalance()`: 계정 잔액 조회

#### 3. XRP 전송
- `sendXRP()`: XRP 전송

#### 4. IOU 관리
- `issueIOU()`: IOU 발행
- `issueKRWIOU()`: KRW IOU 발행
- `issueUSDIOU()`: USD IOU 발행
- `burnIOU()`: IOU 소각
- `burnKRWIOU()`: KRW IOU 소각
- `burnUSDIOU()`: USD IOU 소각

#### 5. TrustLine 관리
- `setTrustLine()`: TrustLine 설정
- `modifyTrustLine()`: TrustLine 수정
- `deleteTrustLine()`: TrustLine 삭제
- `checkTrustLineAuthorization()`: TrustLine 승인 상태 확인

#### 6. 에스크로 기능
- `enableTrustLineLocking()`: TrustLine Locking 활성화
- `disableTrustLineLocking()`: TrustLine Locking 비활성화
- `checkAccountFlags()`: 계정 플래그 확인
- `createEscrow()`: 에스크로 생성
- `finishEscrow()`: 에스크로 완료
- `cancelEscrow()`: 에스크로 취소
- `getEscrowInfo()`: 에스크로 정보 조회
- `getAllEscrows()`: 모든 에스크로 조회
- `createEscrowCondition()`: 에스크로 조건 생성
- `createEscrowFulfillment()`: 에스크로 이행 생성
- `checkEscrowStatus()`: 에스크로 상태 확인

#### 7. 거래 내역
- `getTransactionHistory()`: 거래 내역 조회

#### 8. 배치 처리
- `createIssueKRWIOUTransaction()`: KRW IOU 발행 트랜잭션 생성
- `createBurnKRWIOUTransaction()`: KRW IOU 소각 트랜잭션 생성
- `getSequence()`: 계정 시퀀스 조회

## 주요 기능

### 1. 실시간 정산 시스템
- 기본 정산 (5.8% 수수료)
- 프리미엄 정산 (3% 수수료)
- XRPL 에스크로를 이용한 안전한 정산

### 2. 배치 처리 시스템
- 결제/환불 5개 단위 또는 5초 후 자동 처리
- XRPL Batch 트랜잭션을 이용한 효율적인 처리

### 3. XRPL 통합
- IOU 발행 및 관리
- TrustLine 설정 및 관리
- 에스크로를 이용한 안전한 자금 관리

### 4. 시뮬레이션 기능
- 결제 시뮬레이션
- 환불 시뮬레이션
- 실시간 데이터 업데이트

## 기술 스택

- **Frontend**: Next.js 14, React, TypeScript
- **Styling**: Tailwind CSS
- **Blockchain**: XRPL (XRP Ledger)
- **Libraries**: 
  - `xrpl`: XRPL JavaScript 라이브러리
  - `ripple-binary-codec`: XRPL 바이너리 인코딩
  - `ripple-keypairs`: XRPL 키페어 관리

## 환경 설정

### 필수 환경 변수
```env
NEXT_PUBLIC_KRW_IOU_SEED=your_krw_iou_seed
NEXT_PUBLIC_USD_IOU_SEED=your_usd_iou_seed
NEXT_PUBLIC_ADMIN_ADDR=your_admin_address
NEXT_PUBLIC_ADMIN_SEED=your_admin_seed
NEXT_PUBLIC_KRW_IOU_ADDR=your_krw_iou_address
NEXT_PUBLIC_USD_IOU_ADDR=your_usd_iou_address
```

### 설치 및 실행
```bash
npm install
npm run dev
```

## 라이선스

이 프로젝트는 XRPL Hackathon을 위해 개발되었습니다.