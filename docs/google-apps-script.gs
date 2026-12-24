/**
 * Google Apps Script — Clinic Lead Sheet Receiver (C4)
 *
 * Setup steps (zero secrets committed):
 * 1. Create a new Google Sheet for the client.
 * 2. Open Extensions -> Apps Script, paste this file, Save.
 * 3. Project Settings -> Script Properties -> Add:
 *      SHEET_SECRET = <strong random secret matching Netlify env var SHEET_SECRET>
 * 4. Run setupLeadSheet() once from the Apps Script editor (creates headers,
 *    Status dropdown, and conditional formatting).
 * 5. Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 6. Copy the deployed Web App URL into Netlify env var SHEET_WEBHOOK_URL.
 */

const SHEET_NAME = 'Appointment Requests';
const HEADERS = [
  'Timestamp (IST)',
  'Request ID',
  'Name',
  'Phone',
  'Visit Type / Service',
  'Preferred Slot',
  'Preferred Date',
  'Language',
  'UTM Source',
  'UTM Medium',
  'UTM Campaign',
  'Landing Path',
  'Status',
];

function setupLeadSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }

  // Write header row
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Add Status dropdown (column M = 13) for rows 2..5000
  const statusRange = sheet.getRange(2, 13, 4999, 1);
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['New', 'Called', 'Booked', 'Not interested'], true)
    .setAllowInvalid(false)
    .build();
  statusRange.setDataValidation(rule);

  // Conditional formatting for Status values
  const rules = [
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('New')
      .setBackground('#FFF4E5')
      .setFontColor('#8A4B08')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Called')
      .setBackground('#E6F0FA')
      .setFontColor('#1B4D7E')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Booked')
      .setBackground('#E3F2E9')
      .setFontColor('#115732')
      .setRanges([statusRange])
      .build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenTextEqualTo('Not interested')
      .setBackground('#F3F4F6')
      .setFontColor('#4B5563')
      .setRanges([statusRange])
      .build(),
  ];
  sheet.setConditionalFormatRules(rules);
  sheet.autoResizeColumns(1, HEADERS.length);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const props = PropertiesService.getScriptProperties();
    const expectedSecret = props.getProperty('SHEET_SECRET');
    if (!expectedSecret) {
      return jsonOut({ ok: false, error: 'server_not_configured' });
    }

    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!body.secret || body.secret !== expectedSecret) {
      return jsonOut({ ok: false, error: 'unauthorized' });
    }

    const leadId = String(body.lead_id || '').trim();
    if (!leadId) {
      return jsonOut({ ok: false, error: 'missing_lead_id' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      setupLeadSheet();
    }
    const target = ss.getSheetByName(SHEET_NAME);

    // Reject duplicate lead_id (column B = 2)
    const lastRow = target.getLastRow();
    if (lastRow > 1) {
      const ids = target.getRange(2, 2, lastRow - 1, 1).getValues().flat();
      if (ids.includes(leadId)) {
        return jsonOut({ ok: true, duplicate: true, lead_id: leadId });
      }
    }

    // Prefix text cells starting with =,+,-,@ to prevent CSV/Sheet formula injection
    const safeCell = (val) => {
      const s = String(val ?? '');
      return /^[=+\-@]/.test(s) ? "'" + s : s;
    };

    target.appendRow([
      safeCell(body.timestamp_ist),
      safeCell(leadId),
      safeCell(body.name),
      safeCell(body.phone),
      safeCell(body.visit_type || body.service),
      safeCell(body.time_slot),
      safeCell(body.preferred_date),
      safeCell(body.language),
      safeCell(body.utm_source),
      safeCell(body.utm_medium),
      safeCell(body.utm_campaign),
      safeCell(body.landing_path),
      'New',
    ]);

    return jsonOut({ ok: true, lead_id: leadId });
  } catch (err) {
    return jsonOut({ ok: false, error: 'bad_request' });
  } finally {
    lock.releaseLock();
  }
}
