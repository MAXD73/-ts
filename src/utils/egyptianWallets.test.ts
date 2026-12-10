import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWalletUssdCode,
  detectEgyptianWalletFromPhone,
  estimateWalletFee,
  isValidEgyptianMobile,
  normalizeEgyptianPhone,
} from './egyptianWallets';

test('normalizes Arabic numerals and +20 prefixes cleanly', () => {
  assert.equal(normalizeEgyptianPhone('٠١٠١٢٣٤٥٦٧٨'), '01012345678');
  assert.equal(normalizeEgyptianPhone('+20 11 2345 6789'), '01123456789');
  assert.equal(normalizeEgyptianPhone('00201298765432'), '01298765432');
});

test('validates Egyptian mobile numbers across all 4 carriers', () => {
  assert.equal(isValidEgyptianMobile('01012345678'), true);
  assert.equal(isValidEgyptianMobile('01112345678'), true);
  assert.equal(isValidEgyptianMobile('01212345678'), true);
  assert.equal(isValidEgyptianMobile('01512345678'), true);
  assert.equal(isValidEgyptianMobile('01312345678'), false);
  assert.equal(isValidEgyptianMobile('0101234'), false);
});

test('auto-detects Egyptian e-wallet carrier from phone prefix', () => {
  assert.equal(detectEgyptianWalletFromPhone('01098765432'), 'vodafone_cash');
  assert.equal(detectEgyptianWalletFromPhone('01198765432'), 'etisalat_cash');
  assert.equal(detectEgyptianWalletFromPhone('01298765432'), 'orange_cash');
  assert.equal(detectEgyptianWalletFromPhone('01598765432'), 'we_pay');
  assert.equal(detectEgyptianWalletFromPhone('01998765432'), null);
});

test('estimates transfer and withdrawal fees accurately', () => {
  assert.equal(estimateWalletFee('vodafone_cash', 'vodafone_cash', 1000, 'transfer'), 1);
  assert.equal(estimateWalletFee('vodafone_cash', 'etisalat_cash', 1000, 'transfer'), 5);
  assert.equal(estimateWalletFee('vodafone_cash', 'etisalat_cash', 10000, 'transfer'), 15);
  assert.equal(estimateWalletFee('vodafone_cash', null, 1000, 'withdrawal'), 10);
  assert.equal(estimateWalletFee('instapay', 'vodafone_cash', 5000, 'transfer'), 0);
});

test('generates valid USSD codes for transfers and ATM withdrawals', () => {
  assert.equal(
    buildWalletUssdCode('vodafone_cash', 'transfer', '01012345678', 500),
    '*9*7*01012345678*500#',
  );
  assert.equal(
    buildWalletUssdCode('vodafone_cash', 'withdrawal', '', 1500),
    '*9*3*1500#',
  );
  assert.equal(
    buildWalletUssdCode('etisalat_cash', 'transfer', '01112345678', 250),
    '*777*2*01112345678*250#',
  );
});
