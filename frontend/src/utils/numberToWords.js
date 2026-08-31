// src/utils/numberToWords.js

const a = [
  "", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ",
  "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen "
];

const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function inWords(num) {
  if ((num = num.toString()).length > 9) return "Overflow";
  const n = ("000000000" + num).substr(-9).match(/^(\d{2})(\d{2})(\d{2})(\d{1})(\d{2})$/);
  if (!n) return "";
  let str = "";
  str += n[1] != 0 ? (a[Number(n[1])] || b[n[1][0]] + " " + a[n[1][1]]) + "Crore " : "";
  str += n[2] != 0 ? (a[Number(n[2])] || b[n[2][0]] + " " + a[n[2][1]]) + "Lakh " : "";
  str += n[3] != 0 ? (a[Number(n[3])] || b[n[3][0]] + " " + a[n[3][1]]) + "Thousand " : "";
  str += n[4] != 0 ? (a[Number(n[4])] || b[n[4][0]] + " " + a[n[4][1]]) + "Hundred " : "";
  str += n[5] != 0 ? (str != "" ? "and " : "") + (a[Number(n[5])] || b[n[5][0]] + " " + a[n[5][1]]) : "";
  return str.trim();
}

/**
 * Converts amount into Indian Currency Words (e.g. "Indian Rupee Seventy-Five Thousand Seven Hundred Fifty Only")
 * @param {number|string} amount 
 * @returns {string}
 */
export function convertNumberToIndianWords(amount) {
  const num = Number(amount);
  if (isNaN(num) || num === 0) {
    return "Indian Rupee Zero Only";
  }

  const absoluteNum = Math.abs(num);
  const rupees = Math.floor(absoluteNum);
  const paise = Math.round((absoluteNum - rupees) * 100);

  let result = "Indian Rupee ";
  if (rupees > 0) {
    result += inWords(rupees);
  } else {
    result += "Zero";
  }

  if (paise > 0) {
    result += " and " + inWords(paise) + "Paise";
  }

  result += " Only";
  return result;
}
