import crypto from 'crypto';
import puppeteer, { type Browser } from 'puppeteer';
import { ProposalData, THEMES, ThemeType } from '@/lib/schema/proposal';
import { escapeHtml, isAllowedPuppeteerUrl } from '@/lib/security/sanitize';

const PDF_RENDER_TIMEOUT_MS = 25_000;
const MAX_PDF_CACHE_ENTRIES = 25;

const pdfBufferCache = new Map<string, Buffer>();
let singletonBrowser: Browser | null = null;
let browserLaunchPromise: Promise<Browser> | null = null;

function getCacheKey(proposal: ProposalData, themeType: ThemeType): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ proposal, themeType }))
    .digest('hex');
}

function getCachedPdf(key: string): Buffer | null {
  const hit = pdfBufferCache.get(key);
  if (!hit) return null;
  // Refresh LRU recency
  pdfBufferCache.delete(key);
  pdfBufferCache.set(key, hit);
  return hit;
}

function setCachedPdf(key: string, buffer: Buffer): void {
  if (pdfBufferCache.has(key)) {
    pdfBufferCache.delete(key);
  } else if (pdfBufferCache.size >= MAX_PDF_CACHE_ENTRIES) {
    const oldestKey = pdfBufferCache.keys().next().value;
    if (oldestKey) pdfBufferCache.delete(oldestKey);
  }
  pdfBufferCache.set(key, buffer);
}

async function getBrowserInstance(): Promise<{ browser: Browser; isRemote: boolean }> {
  const wsEndpoint = process.env.BROWSERLESS_WS_ENDPOINT?.trim();
  if (wsEndpoint) {
    const remoteBrowser = await puppeteer.connect({ browserWSEndpoint: wsEndpoint });
    return { browser: remoteBrowser, isRemote: true };
  }

  if (singletonBrowser && singletonBrowser.connected) {
    return { browser: singletonBrowser, isRemote: false };
  }

  if (!browserLaunchPromise) {
    browserLaunchPromise = puppeteer
      .launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--font-render-hinting=none',
        ],
      })
      .then((browser) => {
        singletonBrowser = browser;
        browser.on('disconnected', () => {
          if (singletonBrowser === browser) {
            singletonBrowser = null;
          }
        });
        return browser;
      })
      .finally(() => {
        browserLaunchPromise = null;
      });
  }

  const browser = await browserLaunchPromise;
  return { browser, isRemote: false };
}

export async function generateProposalPDF(
  proposal: ProposalData,
  themeType: ThemeType = 'slate'
): Promise<Buffer> {
  const cacheKey = getCacheKey(proposal, themeType);
  const cached = getCachedPdf(cacheKey);
  if (cached) {
    return cached;
  }

  const theme = THEMES[themeType] || THEMES.slate;
  const htmlContent = compileProposalHTML(proposal, theme);

  const { browser, isRemote } = await getBrowserInstance();
  const page = await browser.newPage();
  page.setDefaultTimeout(PDF_RENDER_TIMEOUT_MS);

  try {
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      if (isAllowedPuppeteerUrl(request.url())) {
        void request.continue();
      } else {
        void request.abort();
      }
    });

    const renderPromise = (async () => {
      await page.setContent(htmlContent, {
        waitUntil: 'domcontentloaded',
        timeout: PDF_RENDER_TIMEOUT_MS,
      });

      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        timeout: PDF_RENDER_TIMEOUT_MS,
        margin: {
          top: '20mm',
          right: '18mm',
          bottom: '20mm',
          left: '18mm',
        },
        displayHeaderFooter: true,
        headerTemplate: `
          <div style="font-size: 8px; color: #94a3b8; width: 100%; display: flex; justify-content: space-between; padding: 0 20mm; font-family: sans-serif;">
            <span>${escapeHtml(proposal.proposalTitle)}</span>
            <span>Confidential Client Proposal</span>
          </div>`,
        footerTemplate: `
          <div style="font-size: 8px; color: #94a3b8; width: 100%; display: flex; justify-content: space-between; padding: 0 20mm; font-family: sans-serif;">
            <span>Prepared for: ${escapeHtml(proposal.clientName)}</span>
            <span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span>
          </div>`,
      });

      return Buffer.from(pdfBuffer);
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('PDF generation timed out after 25s.')), PDF_RENDER_TIMEOUT_MS);
    });

    const resultBuffer = await Promise.race([renderPromise, timeoutPromise]);
    setCachedPdf(cacheKey, resultBuffer);
    return resultBuffer;
  } finally {
    await page.close().catch(() => undefined);
    if (isRemote) {
      await browser.disconnect().catch(() => undefined);
    }
  }
}

export function compileProposalHTML(proposal: ProposalData, theme = THEMES.slate): string {
  const currency = escapeHtml(
    proposal.pricingSummary.currency === 'USD' ? '$' : `${proposal.pricingSummary.currency} `
  );
  const createdDate = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(proposal.proposalTitle)} - Proposal</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@500;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: ${theme.primaryColor};
      --secondary: ${theme.secondaryColor};
      --accent-bg: ${theme.accentBg};
      --badge-bg: ${theme.badgeBg};
      --badge-text: ${theme.badgeText};
      --border: ${theme.borderColor};
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #1e293b;
      background: #ffffff;
      line-height: 1.6;
      font-size: 13.5px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .document-container {
      max-width: 800px;
      margin: 0 auto;
      padding: 10px 0;
    }

    .header-banner {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 24px;
      border-bottom: 2px solid var(--primary);
      margin-bottom: 28px;
    }

    .brand-mark {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: 'Outfit', sans-serif;
      font-weight: 700;
      font-size: 16px;
      color: var(--primary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 8px;
    }

    .brand-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--primary);
    }

    .proposal-title {
      font-family: 'Outfit', sans-serif;
      font-size: 26px;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.25;
      margin-top: 4px;
      max-width: 500px;
    }

    .meta-box {
      text-align: right;
      font-size: 12px;
      color: #64748b;
    }

    .badge-status {
      display: inline-block;
      background: var(--badge-bg);
      color: var(--badge-text);
      font-size: 11px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 9999px;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .client-contractor-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 28px;
    }

    .entity-card {
      background: var(--accent-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 16px;
    }

    .entity-label {
      font-size: 10.5px;
      font-weight: 700;
      color: var(--secondary);
      text-transform: uppercase;
      letter-spacing: 0.8px;
      margin-bottom: 6px;
    }

    .entity-name {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }

    .entity-detail {
      font-size: 12px;
      color: #475569;
      line-height: 1.4;
    }

    .section-title {
      font-family: 'Outfit', sans-serif;
      font-size: 17px;
      font-weight: 700;
      color: var(--primary);
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 12px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      page-break-after: avoid;
    }

    .section-title::before {
      content: '';
      display: inline-block;
      width: 4px;
      height: 16px;
      background: var(--primary);
      border-radius: 2px;
    }

    .section-block {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }

    .paragraph-text {
      color: #334155;
      margin-bottom: 12px;
      white-space: pre-line;
      text-align: justify;
    }

    .deliverables-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 8px;
      margin-top: 10px;
    }

    .deliverable-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 13px;
      color: #1e293b;
      background: #f8fafc;
      padding: 8px 12px;
      border-radius: 6px;
      border-left: 3px solid var(--secondary);
    }

    .icon-check {
      color: var(--secondary);
      font-weight: bold;
      font-size: 14px;
      line-height: 1;
    }

    .exclusions-box {
      margin-top: 14px;
      padding: 12px 14px;
      background: #fffbeb;
      border: 1px solid #fef3c7;
      border-radius: 6px;
      font-size: 12px;
      color: #92400e;
    }

    .exclusions-box ul {
      margin-left: 18px;
      margin-top: 6px;
    }

    /* Milestones Roadmap */
    .milestone-timeline {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .milestone-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }

    .milestone-info {
      flex: 1;
    }

    .milestone-phase {
      font-weight: 700;
      font-size: 14px;
      color: #0f172a;
      margin-bottom: 4px;
    }

    .milestone-badge {
      background: var(--badge-bg);
      color: var(--badge-text);
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .milestone-deliverables {
      font-size: 12px;
      color: #64748b;
      margin-top: 4px;
      list-style-type: square;
      margin-left: 16px;
    }

    /* Pricing Table */
    .table-container {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
      margin-bottom: 16px;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
    }

    .table-container th {
      background: var(--primary);
      color: #ffffff;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 10px 14px;
      text-align: left;
    }

    .table-container td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 13px;
    }

    .table-container tr:last-child td {
      border-bottom: none;
    }

    .table-container tr:nth-child(even) td {
      background: #f8fafc;
    }

    .text-right {
      text-align: right;
    }

    .total-card-wrapper {
      display: flex;
      justify-content: flex-end;
      margin-top: 12px;
    }

    .total-summary-card {
      width: 280px;
      background: var(--accent-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 14px;
    }

    .summary-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #475569;
      margin-bottom: 6px;
    }

    .summary-total {
      display: flex;
      justify-content: space-between;
      font-size: 16px;
      font-weight: 800;
      color: var(--primary);
      padding-top: 8px;
      border-top: 2px solid var(--border);
      margin-top: 6px;
    }

    /* Payment Schedule */
    .schedule-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin-top: 10px;
    }

    .schedule-item {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
    }

    .schedule-title {
      font-weight: 700;
      font-size: 12.5px;
      color: #0f172a;
    }

    .schedule-amount {
      font-size: 15px;
      font-weight: 800;
      color: var(--primary);
      margin: 2px 0;
    }

    .schedule-due {
      font-size: 11px;
      color: #64748b;
    }

    /* ROI Box */
    .roi-highlight-box {
      background: linear-gradient(135deg, var(--accent-bg) 0%, #ffffff 100%);
      border: 1.5px solid var(--border);
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 24px;
    }

    .roi-title {
      font-family: 'Outfit', sans-serif;
      font-size: 14px;
      font-weight: 700;
      color: var(--primary);
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .roi-text {
      font-size: 12.5px;
      color: #334155;
      line-height: 1.5;
    }

    /* Terms */
    .terms-list {
      font-size: 11.5px;
      color: #64748b;
      margin-left: 18px;
      line-height: 1.6;
    }

    .terms-list li {
      margin-bottom: 4px;
    }

    /* Signature Section */
    .sign-section {
      margin-top: 36px;
      page-break-inside: avoid;
    }

    .sign-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 32px;
      margin-top: 16px;
    }

    .sign-box {
      border: 1px dashed #cbd5e1;
      border-radius: 8px;
      padding: 16px;
      background: #fafafa;
    }

    .sign-box-title {
      font-size: 12px;
      font-weight: 700;
      color: #334155;
      margin-bottom: 24px;
    }

    .sign-line {
      border-bottom: 1px solid #94a3b8;
      margin-bottom: 8px;
      padding-bottom: 4px;
      font-size: 11px;
      color: #64748b;
    }

    .sign-meta-row {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #64748b;
      margin-top: 8px;
    }

    @media print {
      body {
        margin: 0;
      }
      .page-break {
        page-break-before: always;
      }
    }
  </style>
</head>
<body>
  <div class="document-container">
    
    <!-- Top Header -->
    <div class="header-banner">
      <div>
        <div class="brand-mark">
          <span class="brand-dot"></span>
          <span>${escapeHtml(proposal.contractorName)}</span>
        </div>
        <h1 class="proposal-title">${escapeHtml(proposal.proposalTitle)}</h1>
      </div>
      <div class="meta-box">
        <div><span class="badge-status">CONFIDENTIAL PROPOSAL</span></div>
        <div><strong>Date:</strong> ${createdDate}</div>
        <div><strong>Timeline:</strong> ${proposal.timelineWeeks} Weeks</div>
        <div><strong>Valid For:</strong> 30 Days</div>
      </div>
    </div>

    <!-- Client & Contractor Info -->
    <div class="client-contractor-grid">
      <div class="entity-card">
        <div class="entity-label">Prepared For</div>
        <div class="entity-name">${escapeHtml(proposal.clientName)}</div>
        <div class="entity-detail">${escapeHtml(proposal.clientContactPerson || 'Primary Stakeholder')}</div>
        ${proposal.clientIndustry ? `<div class="entity-detail">Industry: ${escapeHtml(proposal.clientIndustry)}</div>` : ''}
      </div>

      <div class="entity-card">
        <div class="entity-label">Prepared By</div>
        <div class="entity-name">${escapeHtml(proposal.contractorName)}</div>
        <div class="entity-detail">${escapeHtml(proposal.contractorContact)}</div>
        <div class="entity-detail">Solutions Engineering & Advisory</div>
      </div>
    </div>

    <!-- Executive Summary -->
    <div class="section-block">
      <div class="section-title">1. Executive Summary</div>
      <div class="paragraph-text">${escapeHtml(proposal.executiveSummary)}</div>
    </div>

    <!-- Project Scope & Deliverables -->
    <div class="section-block">
      <div class="section-title">2. Scope of Work & Deliverables</div>
      <p class="paragraph-text">${escapeHtml(proposal.projectScope.overview)}</p>
      
      <div style="font-weight: 700; font-size: 13px; color: #1e293b; margin-top: 14px; margin-bottom: 6px;">Key Deliverables Included:</div>
      <div class="deliverables-grid">
        ${proposal.projectScope.deliverables
          .map(
            (d) => `
          <div class="deliverable-item">
            <span class="icon-check">✔</span>
            <span>${escapeHtml(d)}</span>
          </div>`
          )
          .join('')}
      </div>

      ${
        proposal.projectScope.exclusions && proposal.projectScope.exclusions.length > 0
          ? `
        <div class="exclusions-box">
          <strong>Explicit Project Exclusions (Out of Scope):</strong>
          <ul>
            ${proposal.projectScope.exclusions.map((ex) => `<li>${escapeHtml(ex)}</li>`).join('')}
          </ul>
        </div>`
          : ''
      }
    </div>

    <!-- Timeline & Milestones -->
    <div class="section-block">
      <div class="section-title">3. Project Schedule & Milestones (${proposal.timelineWeeks} Weeks Total)</div>
      <div class="milestone-timeline">
        ${proposal.milestones
          .map(
            (m) => `
          <div class="milestone-card">
            <div class="milestone-info">
              <div class="milestone-phase">${escapeHtml(m.phase)}</div>
              <ul class="milestone-deliverables">
                ${m.deliverables.map((del) => `<li>${escapeHtml(del)}</li>`).join('')}
              </ul>
            </div>
            <div class="milestone-badge">${escapeHtml(m.duration)}</div>
          </div>`
          )
          .join('')}
      </div>
    </div>

    <!-- Investment Breakdown -->
    <div class="section-block">
      <div class="section-title">4. Investment & Pricing Breakdown</div>
      <table class="table-container">
        <thead>
          <tr>
            <th style="width: 50%;">Service / Component</th>
            <th style="width: 15%; text-align: center;">Qty</th>
            <th style="width: 15%; text-align: right;">Rate</th>
            <th style="width: 20%; text-align: right;">Total (${currency.trim()})</th>
          </tr>
        </thead>
        <tbody>
          ${proposal.lineItems
            .map(
              (item) => `
            <tr>
              <td>
                <strong>${escapeHtml(item.title)}</strong>
                <div style="font-size: 11.5px; color: #64748b; margin-top: 2px;">${escapeHtml(item.description)}</div>
              </td>
              <td style="text-align: center; color: #475569;">${item.quantity}</td>
              <td style="text-align: right; color: #475569;">${currency}${item.unitRate.toLocaleString()}</td>
              <td style="text-align: right; font-weight: 700; color: #0f172a;">${currency}${item.total.toLocaleString()}</td>
            </tr>`
            )
            .join('')}
        </tbody>
      </table>

      <div class="total-card-wrapper">
        <div class="total-summary-card">
          <div class="summary-row">
            <span>Subtotal:</span>
            <span>${currency}${proposal.pricingSummary.subtotal.toLocaleString()}</span>
          </div>
          ${
            proposal.pricingSummary.discount > 0
              ? `
            <div class="summary-row" style="color: #16a34a;">
              <span>Discount:</span>
              <span>-${currency}${proposal.pricingSummary.discount.toLocaleString()}</span>
            </div>`
              : ''
          }
          ${
            proposal.pricingSummary.tax > 0
              ? `
            <div class="summary-row">
              <span>Tax / VAT:</span>
              <span>${currency}${proposal.pricingSummary.tax.toLocaleString()}</span>
            </div>`
              : ''
          }
          <div class="summary-total">
            <span>Total Investment:</span>
            <span>${currency}${proposal.pricingSummary.totalCost.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Payment Schedule -->
    ${
      proposal.pricingSummary.paymentSchedule && proposal.pricingSummary.paymentSchedule.length > 0
        ? `
      <div class="section-block">
        <div class="section-title">5. Payment Schedule</div>
        <div class="schedule-grid">
          ${proposal.pricingSummary.paymentSchedule
            .map(
              (sch) => `
            <div class="schedule-item">
              <div class="schedule-title">${escapeHtml(sch.milestone)} (${sch.percentage}%)</div>
              <div class="schedule-amount">${currency}${sch.amount.toLocaleString()}</div>
              <div class="schedule-due">${escapeHtml(sch.dueUpon)}</div>
            </div>`
            )
            .join('')}
        </div>
      </div>`
        : ''
    }

    <!-- ROI Statement -->
    ${
      proposal.roiPitch
        ? `
      <div class="roi-highlight-box">
        <div class="roi-title">💡 Strategic Return on Investment (ROI)</div>
        <div class="roi-text">${escapeHtml(proposal.roiPitch)}</div>
      </div>`
        : ''
    }

    <!-- Terms and Conditions -->
    <div class="section-block">
      <div class="section-title">6. Terms & Commercial Agreement</div>
      <ul class="terms-list">
        ${proposal.termsAndConditions.map((term) => `<li>${escapeHtml(term)}</li>`).join('')}
      </ul>
    </div>

    <!-- Sign-off Section -->
    <div class="sign-section">
      <div class="section-title">7. Acceptance & Sign-off</div>
      <p class="paragraph-text" style="margin-bottom: 16px;">${escapeHtml(proposal.callToAction)}</p>

      <div class="sign-grid">
        <div class="sign-box">
          <div class="sign-box-title">Client Acceptance (${escapeHtml(proposal.clientName)})</div>
          <div class="sign-line">Authorized Signature: </div>
          <div class="sign-line">Printed Name: </div>
          <div class="sign-meta-row">
            <span>Title: </span>
            <span>Date: ____ / ____ / 2026</span>
          </div>
        </div>

        <div class="sign-box">
          <div class="sign-box-title">Contractor Acceptance (${escapeHtml(proposal.contractorName)})</div>
          <div class="sign-line">Authorized Signature: <i>${escapeHtml(proposal.contractorName)}</i></div>
          <div class="sign-line">Printed Name: Lead Representative</div>
          <div class="sign-meta-row">
            <span>Status: Approved</span>
            <span>Date: ${createdDate}</span>
          </div>
        </div>
      </div>
    </div>

  </div>
</body>
</html>`;
}
