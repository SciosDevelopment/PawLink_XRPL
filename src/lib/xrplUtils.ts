import { Client, Wallet, AccountInfoRequest, Payment, TrustSet, TrustSetFlags } from 'xrpl';
import { encodeForSigning, encode } from 'ripple-binary-codec';
import { sign as kpSign, deriveKeypair } from 'ripple-keypairs';

// 관리자 및 IOU 주소 설정
// Client 주소를 Admin 주소로 사용
export const ADMIN_ADDRESS = process.env.NEXT_PUBLIC_ADMIN_ADDR || ''; // 관리자 주소
export const KRW_IOU_ADDRESS = process.env.NEXT_PUBLIC_KRW_IOU_ADDR || ''; // KRW IOU 발행자 주소
export const USD_IOU_ADDRESS = process.env.NEXT_PUBLIC_USD_IOU_ADDR || ''; // USD IOU 발행자 주소

// XRPL 클라이언트 연결
export const connectToXRPL = async (): Promise<Client> => {
  const client = new Client('wss://s.devnet.rippletest.net:51233');
  await client.connect();
  return client;
};

// 지갑 생성
export const generateWallet = (): Wallet => {
  return Wallet.generate();
};

// 지갑 복원 (시드에서)
export const restoreWallet = (seed: string): Wallet => {
  return Wallet.fromSeed(seed);
};

// 계정 정보 조회
export const getAccountInfo = async (client: Client, address: string) => {
  const accountInfoRequest: AccountInfoRequest = {
    command: 'account_info',
    account: address,
  };
  
  const response = await client.request(accountInfoRequest);
  return response.result;
};

// XRP 잔액 조회
export const getXRPBalance = async (client: Client, address: string): Promise<string> => {
  const accountInfo = await getAccountInfo(client, address);
  const balance = accountInfo.account_data.Balance;
  return (parseInt(balance) / 1000000).toString(); // drops를 XRP로 변환
};

// IOU 잔액 조회
export const getIOUBalance = async (
  client: Client,
  address: string,
  currency: string,
  issuer: string
): Promise<string> => {
  try {
    const response = await client.request({
      command: 'account_lines',
      account: address,
      peer: issuer,
    });
    
    const lines = response.result.lines;
    const line = lines.find((line: any) => line.currency === currency);
    
    if (line) {
      return line.balance;
    } else {
      return '0';
    }
  } catch (error) {
    console.error('Error getting IOU balance:', error);
    return '0';
  }
};

// 모든 IOU 잔액 조회
export const getAllIOUBalances = async (
  client: Client,
  address: string
): Promise<Array<{currency: string, issuer: string, balance: string}>> => {
  try {
    const response = await client.request({
      command: 'account_lines',
      account: address,
    });
    
    const lines = response.result.lines;
    return lines.map((line: any) => ({
      currency: line.currency,
      issuer: line.account,
      balance: line.balance,
    }));
  } catch (error) {
    console.error('Error getting all IOU balances:', error);
    return [];
  }
};

// XRP 전송
export const sendXRP = async (
  client: Client,
  wallet: Wallet,
  destination: string,
  amount: string
): Promise<any> => {
  try {
    // 금액 검증 및 변환
    const xrpAmount = parseFloat(amount);
    
    if (isNaN(xrpAmount) || xrpAmount <= 0) {
      throw new Error('유효하지 않은 금액입니다.');
    }
    
    if (xrpAmount < 0.000001) {
      throw new Error('최소 전송 금액은 0.000001 XRP입니다.');
    }
    
    // XRP를 drops로 변환 (1 XRP = 1,000,000 drops)
    const dropsAmount = Math.floor(xrpAmount * 1000000).toString();
    
    console.log(`Sending ${xrpAmount} XRP (${dropsAmount} drops) to ${destination}`);
    
    const payment: Payment = {
      TransactionType: 'Payment',
      Account: wallet.address,
      Destination: destination,
      Amount: dropsAmount,
    };

    // 거래 준비 및 서명
    const prepared = await client.autofill(payment);
    const signed = wallet.sign(prepared);
    
    console.log('Transaction prepared and signed');
    
    // 거래 제출 및 대기
    const result = await client.submitAndWait(signed.tx_blob);
    
    console.log('Transaction result:', result);
    
    return result;
  } catch (error) {
    console.error('Send XRP error:', error);
    throw error;
  }
};

// 거래 내역 조회
export const getTransactionHistory = async (client: Client, address: string) => {
  const response = await client.request({
    command: 'account_tx',
    account: address,
    limit: 20,
  });
  
  return response.result.transactions;
};

// Faucet에서 XRP 받기 (개선된 버전)
export const fundWalletWithFaucet = async (address: string): Promise<any> => {
  try {
    // XRPL 테스트넷 Faucet API 사용
    const response = await fetch('https://faucet.devnet.rippletest.net/accounts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        destination: address,
        xrpAmount: '100',
      }),
    });

    console.log('Faucet response status:', response.status);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Faucet error response:', errorText);
      
      // 400 에러의 경우 더 자세한 정보 제공
      if (response.status === 400) {
        throw new Error(`잘못된 요청입니다. 주소를 확인해주세요: ${address}`);
      } else if (response.status === 429) {
        throw new Error('요청이 너무 많습니다. 잠시 후 다시 시도해주세요.');
      } else {
        throw new Error(`Faucet 요청 실패 (${response.status}): ${errorText}`);
      }
    }

    const result = await response.json();
    console.log('Faucet success:', result);
    return result;
  } catch (error) {
    console.error('Faucet funding failed:', error);
    
    // 네트워크 에러인 경우 다른 방법 시도
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error('네트워크 연결을 확인해주세요.');
    }
    
    throw error;
  }
};

// TrustLine 존재 여부 확인
export const checkTrustLine = async (
  client: Client,
  account: string,
  currency: string,
  issuer: string
): Promise<boolean> => {
  try {
    const response = await client.request({
      command: 'account_lines',
      account: account,
      peer: issuer,
    });
    
    const lines = response.result.lines;
    return lines.some((line: any) => line.currency === currency);
  } catch (error) {
    console.error('Error checking trust line:', error);
    return false;
  }
};

// TrustLine 승인 상태 확인
export const checkTrustLineAuthorization = async (
  client: Client,
  account: string,
  currency: string,
  issuer: string
): Promise<{ exists: boolean; authorized: boolean; limit: string }> => {
  try {
    const response = await client.request({
      command: 'account_lines',
      account: account,
      peer: issuer,
    });
    
    const lines = response.result.lines;
    const line = lines.find((line: any) => line.currency === currency);
    
    if (line) {
      return {
        exists: true,
        authorized: line.authorized === true,
        limit: line.limit || '0'
      };
    } else {
      return {
        exists: false,
        authorized: false,
        limit: '0'
      };
    }
  } catch (error) {
    console.error('Error checking trust line authorization:', error);
    return {
      exists: false,
      authorized: false,
      limit: '0'
    };
  }
};

// TrustLine 설정 (다른 발행자의 IOU를 받기 위해)
export const setTrustLine = async (
  client: Client,
  wallet: Wallet,
  currency: string,
  amount: string,
  issuer: string,
  account?: string
): Promise<any> => {
  try {
    const trustAmount = parseFloat(amount);
    
    if (isNaN(trustAmount) || trustAmount <= 0) {
      throw new Error('유효하지 않은 금액입니다.');
    }
    
    // 계정이 지정되지 않은 경우 지갑 주소 사용
    const accountAddress = account || wallet.address;
    
    const trustSet: TrustSet = {
      TransactionType: 'TrustSet',
      Account: accountAddress,
      LimitAmount: {
        currency: currency,
        issuer: issuer,
        value: amount,
      },
      Flags: TrustSetFlags.tfSetNoRipple,
    };

    // 거래 준비 및 서명
    const prepared = await client.autofill(trustSet);
    const signed = wallet.sign(prepared);
    
    console.log('TrustSet transaction prepared and signed');
    console.log(signed.tx_blob);
    // 거래 제출 및 대기
    const result = await client.submitAndWait(signed.tx_blob);
    
    console.log('TrustSet transaction result:', result);
    
    return result;
  } catch (error) {
    console.error('Set trust line error:', error);
    throw error;
  }
};

export const getSequence = async (client: Client, wallet: Wallet) => {
  const accountInfo = await getAccountInfo(client, wallet.address);
  return accountInfo.account_data.Sequence;
}

export const createIssueKRWIOUTransaction = async (amount: number, seq:any, index:any) => {
  const RawTransaction : any = {
    TransactionType: 'Payment',
    Flags: 0x40000000,  // tfInnerBatchTxn
    Account: KRW_IOU_ADDRESS,
    Destination: ADMIN_ADDRESS,
    Amount: {
      currency: 'KRW',
      issuer: KRW_IOU_ADDRESS,
      value: amount.toString(),
    },
    sequence:seq + index,
    Fee: "0",
    SigningPubKey: ""
  }

  return RawTransaction
}

export const createBurnKRWIOUTransaction = async (amount: number, seq:any, index:any) => {
  const RawTransaction : any = {
    TransactionType: 'Payment',
    Flags: 0x40000000,  // tfInnerBatchTxn
    Account: ADMIN_ADDRESS,
    Destination: KRW_IOU_ADDRESS,
    Amount: {
      currency: 'KRW',
      issuer: KRW_IOU_ADDRESS,
      value: amount.toString(),
    },
    sequence:seq + index,
    Fee: "0",
    SigningPubKey: ""
  }
  
  return RawTransaction
}
// IOU 발행 (Payment 트랜잭션 사용)
export const issueIOU = async (
  client: Client,
  wallet: Wallet,
  currency: string,
  amount: string,
  issuer: string,
  destination?: string
): Promise<any> => {
  try {
    const iouAmount = parseFloat(amount);
    if (isNaN(iouAmount) || iouAmount <= 0) { throw new Error('유효하지 않은 금액입니다.'); }
    destination = destination || wallet.address;
  
    if (issuer === destination) { throw new Error('Issuer and destination cannot be the same address'); }
  
    const trustLineStatus = await checkTrustLineAuthorization(client, destination, currency, issuer);
    
    if (!trustLineStatus.exists) {
      if (destination !== wallet.address) { await setTrustLine(client, wallet, currency, '2000000000', issuer, destination); }
    }
    
    // IOU 발행을 위한 Payment 트랜잭션
    const payment: Payment = {
      TransactionType: 'Payment',
      Account: issuer, // 발행자 주소를 Account로 설정
      Destination: destination,
      Amount: {
        currency: currency,
        issuer: issuer,
        value: amount,
      },
    };
    console.log('payment', payment)
    // 거래 준비 및 서명
    
    const prepared = await client.autofill(payment);
    let signed = null;
    if(currency === 'KRW') {
      const krwSeed = process.env.NEXT_PUBLIC_KRW_IOU_SEED;
      const krwWallet = Wallet.fromSeed(krwSeed || '');
      if(krwWallet === null) { throw new Error('Failed to sign transaction') }
      signed = krwWallet.sign(prepared);
    }
    else if(currency === 'USD') {
      const usdSeed = process.env.NEXT_PUBLIC_USD_IOU_SEED;
      const usdWallet = Wallet.fromSeed(usdSeed || '');
      if(usdWallet === null) { throw new Error('Failed to sign transaction') }
      signed = usdWallet.sign(prepared);
    }    

    console.log('Payment transaction prepared and signed for IOU issuance')
    if(signed === null) { throw new Error('Failed to sign transaction') }
    
    // 거래 제출 및 대기
    const result = await client.submitAndWait(signed.tx_blob)
    console.log('Payment transaction result for IOU issuance:', result);
    
    return result;
  } catch (error) {
    console.error('Issue IOU error:', error);
    throw error;
  }
};

// KRW IOU 발행 (1:1 매칭)
export const issueKRWIOU = async (
  client: Client,
  wallet: Wallet,
  amount: string
): Promise<any> => {
  try {
    // Admin을 발행자로, KRW IOU 주소를 수신자로 사용
    const issuer = KRW_IOU_ADDRESS;
    const destination = ADMIN_ADDRESS;
    
    console.log(`Issuing KRW IOU from ${issuer} to ${destination}`);
    
    // Payment 트랜잭션으로 IOU 발행
    return await issueIOU(client, wallet, 'KRW', amount, issuer);
  } catch (error) {
    console.error('KRW IOU issuance failed:', error);
    throw error;
  }
};

// USD IOU 발행 (1:1 매칭)
export const issueUSDIOU = async (
  client: Client,
  wallet: Wallet,
  amount: string
): Promise<any> => {
  try {
    // Admin을 발행자로, USD IOU 주소를 수신자로 사용
    const issuer = USD_IOU_ADDRESS;
    const destination = ADMIN_ADDRESS;
    
    console.log(`Issuing USD IOU from ${issuer} to ${destination}`);
    
    // Payment 트랜잭션으로 IOU 발행
    return await issueIOU(client, wallet, 'USD', amount, issuer);
  } catch (error) {
    console.error('USD IOU issuance failed:', error);
    throw error;
  }
};

// KRW IOU 주소로 TrustLine 설정
export const setKRWIOUTrustLine = async (
  client: Client,
  wallet: Wallet
): Promise<any> => {
  return setTrustLine(client, wallet, 'KRW', '2000000000', KRW_IOU_ADDRESS, ADMIN_ADDRESS);
};

// USD IOU 주소로 TrustLine 설정
export const setUSDIOUTrustLine = async (client: Client, wallet: Wallet): Promise<any> => {
  return setTrustLine(client, wallet, 'USD', '10000000', USD_IOU_ADDRESS, ADMIN_ADDRESS);
};

// IOU 소각 (Burn)
export const burnIOU = async (
  client: Client,
  wallet: Wallet,
  currency: string,
  amount: string,
  issuer: string
): Promise<any> => {
  try {
    console.log(`IOU 소각 시작: ${currency} ${amount}`);
    
    // 소각할 IOU의 발행자 지갑 가져오기
    let issuerWallet: Wallet;
    if (currency === 'KRW') {
      const krwSeed = process.env.NEXT_PUBLIC_KRW_IOU_SEED;
      if (!krwSeed) {
        throw new Error('KRW IOU 시드가 설정되지 않았습니다. 환경 변수 NEXT_PUBLIC_KRW_IOU_SEED를 확인해주세요.');
      }
      issuerWallet = Wallet.fromSeed(krwSeed);
    } else if (currency === 'USD') {
      const usdSeed = process.env.NEXT_PUBLIC_USD_IOU_SEED;
      if (!usdSeed) {
        throw new Error('USD IOU 시드가 설정되지 않았습니다. 환경 변수 NEXT_PUBLIC_USD_IOU_SEED를 확인해주세요.');
      }
      issuerWallet = Wallet.fromSeed(usdSeed);
    } else {
      throw new Error('지원하지 않는 통화입니다. KRW 또는 USD만 지원됩니다.');
    }

    // 소각 트랜잭션 생성 (발행자에게 IOU를 전송하여 소각)
    const burnPayment: Payment = {
      TransactionType: 'Payment',
      Account: wallet.address, // 소각 요청자
      Destination: issuerWallet.address, // 발행자 (소각 대상)
      Amount: {
        currency: currency,
        issuer: issuerWallet.address,
        value: amount,
      },
    };

    // 트랜잭션 준비 및 서명
    const prepared = await client.autofill(burnPayment);
    const signed = wallet.sign(prepared);

    // 트랜잭션 제출
    const result = await client.submitAndWait(signed.tx_blob);
    return result;
    
  } catch (error) {
    console.error('IOU 소각 실패:', error);
    throw error;
  }
};

// KRW IOU 소각
export const burnKRWIOU = async (client: Client, wallet: Wallet, amount: string): Promise<any> => {
  return burnIOU(client, wallet, 'KRW', amount, KRW_IOU_ADDRESS);
};

// USD IOU 소각
export const burnUSDIOU = async (client: Client, wallet: Wallet, amount: string): Promise<any> => {
  return burnIOU(client, wallet, 'USD', amount, USD_IOU_ADDRESS);
};

// IOU 에스크로를 위한 TrustLine Locking 활성화
export const enableTrustLineLocking = async (
  client: Client,
  wallet: Wallet
): Promise<any> => {
  try {
    const accountSet: any = {
      TransactionType: 'AccountSet',
      Account: wallet.address,
      SetFlag: 17, // asfAllowTrustLineLocking
    };

    const prepared = await client.autofill(accountSet);
    const signed = wallet.sign(prepared);
    const result = await client.submitAndWait(signed.tx_blob);

    console.log('TrustLine Locking 활성화 성공:', result);
    return result;
  } catch (error) {
    console.error('TrustLine Locking 활성화 실패:', error);
    throw error;
  }
};

// TrustLine Locking 비활성화
export const disableTrustLineLocking = async (
  client: Client,
  wallet: Wallet
): Promise<any> => {
  try {
    const accountSet: any = {
      TransactionType: 'AccountSet',
      Account: wallet.address,
      ClearFlag: 17, // asfAllowTrustLineLocking
    };

    const prepared = await client.autofill(accountSet);
    const signed = wallet.sign(prepared);
    const result = await client.submitAndWait(signed.tx_blob);

    console.log('TrustLine Locking 비활성화 성공:', result);
    return result;
  } catch (error) {
    console.error('TrustLine Locking 비활성화 실패:', error);
    throw error;
  }
};

// 계정 플래그 확인
export const checkAccountFlags = async (
  client: Client,
  account: string
): Promise<any> => {
  try {
    const result = await client.request({
      command: 'account_info',
      account: account,
    });

    const accountData = result.result.account_data;
    const flags = accountData.Flags;
    
    // TrustLine Locking 플래그 확인
    const hasTrustLineLocking = (flags & 0x00020000) !== 0; // 17번 플래그
    
    console.log('계정 플래그 정보:', {
      account: account,
      flags: flags,
      hasTrustLineLocking: hasTrustLineLocking,
    });

    return {
      account: account,
      flags: flags,
      hasTrustLineLocking: hasTrustLineLocking,
    };
  } catch (error) {
    console.error('계정 플래그 확인 실패:', error);
    throw error;
  }
  };

// XRPL 시간 계산 함수 (Ripple Epoch 기준)
const Now = () => {
  return Math.floor(Date.now() / 1000) - 946_684_800; // 2000-01-01 00:00:00 UTC부터의 초
};
// 에스크로 생성
export const createEscrow = async (
  client: Client,
  wallet: Wallet,
  destination: string,
  amount: string
): Promise<any> => {
  try {
    const escrowCreate: any = {
      TransactionType: 'EscrowCreate',
      Account: wallet.address,
      Destination: destination,
      Amount: {
        currency: 'KRW',
        issuer: KRW_IOU_ADDRESS,
        value: amount,
      },
      FinishAfter: Now() + 5, // 최소 완료시간 (초 단위)
      CancelAfter: Now() + 120, // 취소 가능 시간 (초 단위)
    };

    const prepared = await client.autofill(escrowCreate);
    const signed = wallet.sign(prepared);
    const result = await client.submitAndWait(signed.tx_blob)

    console.log('에스크로 생성 성공:', result);
    return {...result, Sequence: prepared.Sequence};
  } catch (error) {
    console.error('에스크로 생성 실패:', error);
    throw error;
  }
};

// 에스크로 완료 (조건부)
export const finishEscrow = async (
  client: Client,
  wallet: Wallet,
  owner: string,
  offerSequence: number,
  condition?: string,
  fulfillment?: string
): Promise<any> => {
  try {
    const escrowFinish: any = {
      TransactionType: 'EscrowFinish',
      Account: wallet.address,
      Owner: owner,
      OfferSequence: offerSequence,
    };

    // 조건이 있으면 추가
    if (condition) {
      escrowFinish.Condition = condition;
    }

    // 이행이 있으면 추가
    if (fulfillment) {
      escrowFinish.Fulfillment = fulfillment;
    }

    const prepared = await client.autofill(escrowFinish);
    const signed = wallet.sign(prepared);
    const result = await client.submitAndWait(signed.tx_blob);

    console.log('에스크로 완료 성공:', result);
    return result;
  } catch (error) {
    console.error('에스크로 완료 실패:', error);
    throw error;
  }
};

// 에스크로 취소
export const cancelEscrow = async (
  client: Client,
  wallet: Wallet,
  owner: string,
  offerSequence: number
): Promise<any> => {
  try {
    const escrowCancel: any = {
      TransactionType: 'EscrowCancel',
      Account: wallet.address,
      Owner: owner,
      OfferSequence: offerSequence,
    };

    const prepared = await client.autofill(escrowCancel);
    const signed = wallet.sign(prepared);
    const result = await client.submitAndWait(signed.tx_blob);

    console.log('에스크로 취소 성공:', result);
    return result;
  } catch (error) {
    console.error('에스크로 취소 실패:', error);
    throw error;
  }
};

// 에스크로 정보 조회
export const getEscrowInfo = async (
  client: Client,
  account: string,
  sequence: number
): Promise<any> => {
  try {
    const result = await client.request({
      command: 'account_objects',
      account: account,
      type: 'escrow',
      ledger_index: 'validated',
    });

    // 특정 시퀀스의 에스크로 찾기
    const escrow = result.result.account_objects.find(
      (obj: any) => obj.PreviousTxnLgrSeq === sequence
    );

    return escrow;
  } catch (error) {
    console.error('에스크로 정보 조회 실패:', error);
    throw error;
  }
};

// 계정의 모든 에스크로 조회
export const getAllEscrows = async (
  client: Client,
  account: string
): Promise<any[]> => {
  try {
    const result = await client.request({
      command: 'account_objects',
      account: account,
      type: 'escrow',
      ledger_index: 'validated',
    });

    return result.result.account_objects;
  } catch (error) {
    console.error('에스크로 목록 조회 실패:', error);
    throw error;
  }
};

// 에스크로 조건 생성 (SHA-256 해시)
export const createEscrowCondition = (condition: string): string => {
  const crypto = require('crypto');
  const hash = crypto.createHash('sha256').update(condition).digest('hex');
  return hash.toUpperCase();
};

// 에스크로 이행 생성 (조건의 원본)
export const createEscrowFulfillment = (condition: string): string => {
  // 조건의 원본을 hex로 변환
  return Buffer.from(condition).toString('hex').toUpperCase();
};

// 에스크로 상태 확인
export const checkEscrowStatus = async (
  client: Client,
  account: string,
  sequence: number
): Promise<'active' | 'finished' | 'cancelled' | 'not_found'> => {
  try {
    const escrow = await getEscrowInfo(client, account, sequence);
    
    if (!escrow) {
      return 'not_found';
    }

    // 에스크로가 완료되었는지 확인
    if (escrow.FinishedAfter) {
      return 'finished';
    }

    // 에스크로가 취소되었는지 확인
    if (escrow.CancelAfter) {
      return 'cancelled';
    }

    return 'active';
  } catch (error) {
    console.error('에스크로 상태 확인 실패:', error);
    return 'not_found';
  }
};

// 연결 해제
export const disconnectFromXRPL = async (client: Client): Promise<void> => {
  await client.disconnect();
};
