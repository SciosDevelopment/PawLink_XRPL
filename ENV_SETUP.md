# 환경 변수 설정 가이드

## tefBAD_AUTH 에러 해결 방법

`tefBAD_AUTH` 에러는 XRPL에서 인증 실패를 의미합니다. 이 프로젝트에서는 IOU 발행 시 환경 변수가 설정되지 않아서 발생합니다.

## 해결 방법

### 1. .env.local 파일 생성

프로젝트 루트 디렉토리에 `.env.local` 파일을 생성하고 다음 내용을 추가하세요:

```bash
# XRPL 환경 변수 설정
# 관리자 주소 (기본값 사용)
NEXT_PUBLIC_ADMIN_ADDR=rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH

# KRW IOU 발행자 주소 (기본값 사용)
NEXT_PUBLIC_KRW_IOU_ADDR=rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH

# USD IOU 발행자 주소 (기본값 사용)
NEXT_PUBLIC_USD_IOU_ADDR=rN7n7otQDd6FczFgLdSqtcsAUxDkw6fzRH

# KRW IOU 발행자 시드 (테스트넷용)
NEXT_PUBLIC_KRW_IOU_SEED=sn3nxiW7v8KXzPzAqzyBXFm8K5K2

# USD IOU 발행자 시드 (테스트넷용)
NEXT_PUBLIC_USD_IOU_SEED=sn3nxiW7v8KXzPzAqzyBXFm8K5K2

# 관리자 시드 (필요시 사용)
NEXT_PUBLIC_ADMIN_SEED=sn3nxiW7v8KXzPzAqzyBXFm8K5K2
```

### 2. 테스트넷 시드 생성

위의 시드는 예시입니다. 실제로는 다음 방법으로 테스트넷용 시드를 생성하세요:

1. **XRPL Testnet Faucet 사용**:
   - https://xrpl.org/xrp-testnet-faucet.html 방문
   - 새 지갑 생성 또는 기존 시드 입력
   - 테스트넷 XRP 받기

2. **XRPL CLI 사용**:
   ```bash
   # XRPL CLI 설치
   npm install -g xrpl-cli
   
   # 새 지갑 생성
   xrpl-cli generate-wallet
   ```

3. **코드에서 생성**:
   ```javascript
   import { Wallet } from 'xrpl';
   const wallet = Wallet.generate();
   console.log('Address:', wallet.address);
   console.log('Seed:', wallet.seed);
   ```

### 3. 환경 변수 확인

환경 변수가 올바르게 설정되었는지 확인하려면:

1. 개발 서버 재시작:
   ```bash
   npm run dev
   ```

2. 브라우저 개발자 도구에서 확인:
   ```javascript
   console.log(process.env.NEXT_PUBLIC_KRW_IOU_SEED);
   console.log(process.env.NEXT_PUBLIC_USD_IOU_SEED);
   ```

### 4. 주의사항

- **보안**: 시드는 절대 공개하지 마세요
- **테스트넷 전용**: 위 시드들은 테스트넷용입니다
- **실제 운영**: 실제 운영 환경에서는 안전한 곳에 시드를 보관하세요
- **환경 변수**: `.env.local` 파일은 `.gitignore`에 포함되어 있어 Git에 커밋되지 않습니다

## 에러 메시지

환경 변수가 설정되지 않은 경우 다음과 같은 에러 메시지가 표시됩니다:

- "KRW IOU 시드가 설정되지 않았습니다. 환경 변수 NEXT_PUBLIC_KRW_IOU_SEED를 확인해주세요."
- "USD IOU 시드가 설정되지 않았습니다. 환경 변수 NEXT_PUBLIC_USD_IOU_SEED를 확인해주세요."

이 메시지가 나타나면 위의 단계를 따라 환경 변수를 설정해주세요.
