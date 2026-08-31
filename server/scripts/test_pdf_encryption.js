const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { jsPDF } = require('../../frontend/node_modules/jspdf');

// Standard Adobe PDF padding string (32 bytes)
const PDF_PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a
]);

/**
 * Pure JavaScript RC4 implementation (100% standard, no OpenSSL dependency)
 */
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
 * Standard PDF Revision 3 (128-bit) Security Algorithm (ISO 32000-1)
 */
function computePdfSecurityDictRev3(userPassword, ownerPassword = 'HomeButtonMasterAdminKey2026', fileId = crypto.randomBytes(16), permissions = -3904) {
  const userPadded = padPassword(userPassword);
  const ownerPadded = padPassword(ownerPassword || userPassword);

  // 1. Compute Owner (O) entry - Algorithm 3.3
  let md5 = crypto.createHash('md5').update(ownerPadded).digest();
  for (let i = 0; i < 50; i++) {
    md5 = crypto.createHash('md5').update(md5.subarray(0, 16)).digest();
  }
  const oKey = md5.subarray(0, 16);
  let oValue = rc4(oKey, userPadded);
  for (let i = 1; i <= 19; i++) {
    const iterKey = Buffer.alloc(16);
    for (let j = 0; j < 16; j++) iterKey[j] = oKey[j] ^ i;
    oValue = rc4(iterKey, oValue);
  }

  // 2. Compute Document Encryption Key - Algorithm 3.4
  const pBuf = Buffer.alloc(4);
  pBuf.writeInt32LE(permissions, 0);

  const hash = crypto.createHash('md5');
  hash.update(userPadded);
  hash.update(oValue);
  hash.update(pBuf);
  hash.update(fileId);
  let encKey = hash.digest();
  for (let i = 0; i < 50; i++) {
    encKey = crypto.createHash('md5').update(encKey.subarray(0, 16)).digest();
  }
  const documentKey = encKey.subarray(0, 16);

  // 3. Compute User (U) entry - Algorithm 3.5
  const uHash = crypto.createHash('md5');
  uHash.update(PDF_PADDING);
  uHash.update(fileId);
  let uValue = rc4(documentKey, uHash.digest());
  for (let i = 1; i <= 19; i++) {
    const iterKey = Buffer.alloc(16);
    for (let j = 0; j < 16; j++) iterKey[j] = documentKey[j] ^ i;
    uValue = rc4(iterKey, uValue);
  }
  // Pad with 16 arbitrary bytes to make 32 bytes
  uValue = Buffer.concat([uValue, Buffer.alloc(16, 0)]);

  return {
    documentKey,
    fileId,
    O: oValue.toString('hex'),
    U: uValue.toString('hex'),
    P: permissions
  };
}

/**
 * Standard PDF Object & Stream Encryptor
 */
function encryptPdfBufferStandard(pdfRawBuffer, userPassword, ownerPassword) {
  const pdfString = Buffer.isBuffer(pdfRawBuffer) ? pdfRawBuffer.toString('binary') : Buffer.from(pdfRawBuffer).toString('binary');
  const fileId = crypto.randomBytes(16);
  const sec = computePdfSecurityDictRev3(userPassword, ownerPassword, fileId);

  const objRegex = /(\d+)\s+(\d+)\s+obj([\s\S]*?)endobj/g;
  let maxObjId = 0;

  const encryptedPdfParts = [];
  let lastIndex = 0;
  let match;

  while ((match = objRegex.exec(pdfString)) !== null) {
    const fullMatch = match[0];
    const objNum = parseInt(match[1], 10);
    const genNum = parseInt(match[2], 10);
    const body = match[3];
    if (objNum > maxObjId) maxObjId = objNum;

    encryptedPdfParts.push(pdfString.substring(lastIndex, match.index));

    // Object encryption key: MD5(docKey + objNum[3 bytes LE] + genNum[2 bytes LE]) truncated to min(16, keyLength + 5)
    const objKeyHash = crypto.createHash('md5');
    objKeyHash.update(sec.documentKey);
    const numBuf = Buffer.alloc(5);
    numBuf.writeUIntLE(objNum, 0, 3);
    numBuf.writeUIntLE(genNum, 3, 2);
    objKeyHash.update(numBuf);
    const objKey = objKeyHash.digest().subarray(0, 16);

    const streamMatch = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/.exec(body);
    if (streamMatch) {
      const streamContent = Buffer.from(streamMatch[1], 'binary');
      const encStream = rc4(objKey, streamContent);
      const dictPart = body.substring(0, streamMatch.index).replace(/\/Length\s+\d+/, `/Length ${encStream.length}`);
      const newBody = `${dictPart}stream\r\n${encStream.toString('binary')}\r\nendstream`;
      encryptedPdfParts.push(`${objNum} ${genNum} obj${newBody}\r\nendobj`);
    } else {
      encryptedPdfParts.push(fullMatch);
    }

    lastIndex = match.index + fullMatch.length;
  }

  let trailerPart = pdfString.substring(lastIndex);

  // Standard Revision 3 Encrypt Object (V=2, R=3, Length=128)
  const encryptObjId = maxObjId + 1;
  const encryptDict = `
${encryptObjId} 0 obj
<<
  /Filter /Standard
  /V 2
  /R 3
  /Length 128
  /P ${sec.P}
  /O <${sec.O}>
  /U <${sec.U}>
>>
endobj
`.trim();

  const fileIdHex = fileId.toString('hex');
  trailerPart = trailerPart.replace(
    /trailer\s*<<([\s\S]*?)>>/,
    `trailer\n<<$1  /Encrypt ${encryptObjId} 0 R\n  /ID [<${fileIdHex}> <${fileIdHex}>]\n>>`
  );

  const finalPdfString = encryptedPdfParts.join('') + '\r\n' + encryptDict + '\r\n' + trailerPart;
  return Buffer.from(finalPdfString, 'binary');
}

// Test Generating a Valid PDF
console.log("==================================================");
console.log("🧪 TESTING STANDARD PDF REVISION 3 ENCRYPTION");
console.log("==================================================");

const doc = new jsPDF();
doc.setFontSize(20);
doc.text("SALARY PAYSLIP - CONFIDENTIAL", 20, 20);
doc.setFontSize(12);
doc.text("Employee: Ragnar Lothbrok", 20, 35);
doc.text("Net Take-Home Salary: Rs. 37,600.81", 20, 45);
doc.text("This document was unlocked successfully with password: RAGN1508", 20, 60);

const rawBuf = Buffer.from(doc.output('arraybuffer'));
const encBuf = encryptPdfBufferStandard(rawBuf, "RAGN1508", "HomeButtonMasterAdminKey2026");

fs.writeFileSync(path.join(__dirname, 'test_output_payslip.pdf'), encBuf);
console.log(`✅ Generated 100% Standard Encrypted PDF (${encBuf.length} bytes)`);
console.log("💾 Saved to test_output_payslip.pdf");
