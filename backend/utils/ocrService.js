const Tesseract = require('tesseract.js');

const OCR_TIMEOUT_MS = 15000;

const FULL_CHASSIS_REGEX = /[A-Z0-9]{17}/g;
const PARTIAL_CHASSIS_REGEX = /(?:chassis|vin|frame)[:\s#]*([A-Z0-9]{10,17})/gi;

function failedResult(raw_text = '', confidence = 0) {
  return {
    success: false,
    extracted_chassis: null,
    confidence,
    raw_text: raw_text.slice(0, 500),
    method: 'failed',
  };
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise(resolve => setTimeout(() => resolve({ timedOut: true }), ms)),
  ]);
}

async function extractChassisFromRC(imagePath) {
  try {
    const outcome = await withTimeout(
      Tesseract.recognize(imagePath, 'eng'),
      OCR_TIMEOUT_MS
    );

    if (outcome.timedOut) {
      return failedResult();
    }

    const rawText = outcome.data?.text || '';
    const confidence = outcome.data?.confidence ?? 0;
    const upperText = rawText.toUpperCase();

    const fullMatches = upperText.match(FULL_CHASSIS_REGEX);
    if (fullMatches && fullMatches.length > 0) {
      return {
        success: true,
        extracted_chassis: fullMatches[0],
        confidence,
        raw_text: rawText.slice(0, 500),
        method: 'regex_full',
      };
    }

    const partialMatches = [...rawText.matchAll(PARTIAL_CHASSIS_REGEX)];
    if (partialMatches.length > 0) {
      return {
        success: true,
        extracted_chassis: partialMatches[0][1].toUpperCase(),
        confidence,
        raw_text: rawText.slice(0, 500),
        method: 'regex_partial',
      };
    }

    return failedResult(rawText, confidence);
  } catch (error) {
    return failedResult();
  }
}

function chassisMatches(extracted, dbChassis) {
  if (!extracted || !dbChassis) return false;
  const a = extracted.toString().trim().toUpperCase();
  const b = dbChassis.toString().trim().toUpperCase();
  if (a === b) return true;
  if (a.length >= 8 && b.length >= 8 && a.slice(-8) === b.slice(-8)) return true;
  return false;
}

module.exports = { extractChassisFromRC, chassisMatches };
