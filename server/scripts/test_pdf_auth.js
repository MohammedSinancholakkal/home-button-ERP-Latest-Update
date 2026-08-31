const crypto = require('crypto');
const fs = require('fs');

const PDF_PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a
]);

function rc4(key, data) {
  const S = [];
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + key[i % key.length]) % 256;
    [S[i], S[j]] = [S[j], S[i]];
  }
  let i = 0;
  j = 0;
  const out = Buffer.alloc(data.length);
  for (let k = 0; k < data.length; k++) {
    i = (i + 1) % 256;
    j = (j + S[i]) % 256;
    [S[i], S[j]] = [S[j], S[i]];
    out[k] = data[k] ^ S[(S[i] + S[j]) % 256];
  }
  return out;
}

function padPassword(pwd) {
  const buf = Buffer.alloc(32);
  const pwdBuf = Buffer.from(pwd || '', 'utf8');
  if (pwdBuf.length >= 32) {
    pwdBuf.copy(buf, 0, 0, 32);
  } else {
    pwdBuf.copy(buf, 0);
    PDF_PADDING.copy(buf, pwdBuf.length, 0, 32 - pwdBuf.length);
  }
  return buf;
}

/**
 * Standard Algorithm 3.6 (Authenticating User Password against /U and /O)
 */
function authenticateUserPassword(userPassword, O_raw, U_raw, P, fileId) {
  const userPadded = padPassword(userPassword);
  
  // 1. Compute docKey
  const pBuf = Buffer.alloc(4);
  pBuf.writeInt32LE(P, 0);

  const hash = crypto.createHash('md5');
  hash.update(userPadded);
  hash.update(O_raw);
  hash.update(pBuf);
  hash.update(fileId);
  let encKey = hash.digest();
  for (let i = 0; i < 50; i++) {
    encKey = crypto.createHash('md5').update(encKey.subarray(0, 16)).digest();
  }
  const documentKey = encKey.subarray(0, 16);

  // 2. Compute test U
  const uHash = crypto.createHash('md5');
  uHash.update(PDF_PADDING);
  uHash.update(fileId);
  let uValue = rc4(documentKey, uHash.digest());
  for (let i = 1; i <= 19; i++) {
    const iterKey = Buffer.alloc(16);
    for (let j = 0; j < 16; j++) iterKey[j] = documentKey[j] ^ i;
    uValue = rc4(iterKey, uValue);
  }

  // Compare first 16 bytes of U_raw with uValue
  const isValid = uValue.subarray(0, 16).equals(U_raw.subarray(0, 16));
  return { isValid, documentKey };
}

// Test Authenticating
const fileId = crypto.randomBytes(16);
const userPassword = "RAGN1508";
const userPadded = padPassword(userPassword);
const ownerPadded = padPassword("AdminPass");

// 1. O
let md5 = crypto.createHash('md5').update(ownerPadded).digest();
for (let i = 0; i < 50; i++) md5 = crypto.createHash('md5').update(md5.subarray(0, 16)).digest();
const oKey = md5.subarray(0, 16);
let oValue = rc4(oKey, userPadded);
for (let i = 1; i <= 19; i++) {
  const k = Buffer.alloc(16);
  for (let j = 0; j < 16; j++) k[j] = oKey[j] ^ i;
  oValue = rc4(k, oValue);
}

// 2. Doc key
const pBuf = Buffer.alloc(4);
pBuf.writeInt32LE(-3904, 0);
const hash = crypto.createHash('md5');
hash.update(userPadded);
hash.update(oValue);
hash.update(pBuf);
hash.update(fileId);
let encKey = hash.digest();
for (let i = 0; i < 50; i++) encKey = crypto.createHash('md5').update(encKey.subarray(0, 16)).digest();
const documentKey = encKey.subarray(0, 16);

// 3. U
const uHash = crypto.createHash('md5');
uHash.update(PDF_PADDING);
uHash.update(fileId);
let uValue = rc4(documentKey, uHash.digest());
for (let i = 1; i <= 19; i++) {
  const k = Buffer.alloc(16);
  for (let j = 0; j < 16; j++) k[j] = documentKey[j] ^ i;
  uValue = rc4(k, uValue);
}
const U_full = Buffer.concat([uValue, Buffer.alloc(16, 0)]);

// Test Auth
const correctTest = authenticateUserPassword("RAGN1508", oValue, U_full, -3904, fileId);
console.log("🔑 Authenticating with 'RAGN1508':", correctTest.isValid ? "✅ SUCCESS / UNLOCKED" : "❌ FAILED");

const wrongTest = authenticateUserPassword("WRONG1234", oValue, U_full, -3904, fileId);
console.log("🔑 Authenticating with 'WRONG1234':", wrongTest.isValid ? "❌ INCORRECT ACCEPTED" : "✅ REJECTED AS EXPECTED");
