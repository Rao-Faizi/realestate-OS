import type { PropertyDetailContent } from "@/lib/property-detail-enrichment";
import type { Property } from "@/lib/properties";

export interface LuxuryBrochureInput {
  property: Property;
  detail: PropertyDetailContent;
  priceLabel: string;
  companyName?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildBrochureDocument(input: LuxuryBrochureInput): string {
  const { property, detail, priceLabel, companyName = "RealEstate OS" } = input;
  const title = escapeHtml(detail.displayTitle);
  const location = escapeHtml(property.location);
  const type = escapeHtml(property.type);
  const description = escapeHtml(detail.description);
  const price = escapeHtml(priceLabel);
  const hero = escapeHtml(detail.heroImage);
  const company = escapeHtml(companyName);

  const specs = [
    { label: "Bedrooms", value: String(detail.specs.bedrooms) },
    { label: "Bathrooms", value: String(detail.specs.bathrooms) },
    { label: "Area", value: escapeHtml(detail.specs.area) },
    { label: "Parking", value: String(detail.specs.parking) },
  ];

  const specCells = specs
    .map(
      (s) => `
      <div class="spec">
        <p class="spec-value">${s.value}</p>
        <p class="spec-label">${s.label}</p>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title} — Luxury Brochure</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      background: #020617;
      color: #f8fafc;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 800px;
      margin: 0 auto;
      background: #020617;
    }
    .cover {
      width: 100%;
      height: 320px;
      object-fit: cover;
      display: block;
    }
    .cover-wrap {
      position: relative;
    }
    .cover-gradient {
      position: absolute;
      inset: 0;
      background: linear-gradient(to top, #020617 0%, transparent 55%);
    }
    .header {
      padding: 28px 32px 20px;
    }
    .brand {
      font-size: 10px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: #a78bfa;
      margin-bottom: 8px;
    }
    .location {
      display: inline-block;
      font-size: 11px;
      color: #94a3b8;
      border: 1px solid #334155;
      border-radius: 999px;
      padding: 4px 12px;
      margin-bottom: 12px;
    }
    h1 {
      font-size: 28px;
      font-weight: 600;
      line-height: 1.2;
      margin-bottom: 8px;
    }
    .price {
      font-family: ui-monospace, monospace;
      font-size: 22px;
      font-weight: 700;
      color: #c4b5fd;
    }
    .type {
      margin-top: 6px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #64748b;
    }
    .specs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      padding: 0 32px 24px;
    }
    .spec {
      border: 1px solid #1e293b;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.6);
      padding: 16px 8px;
      text-align: center;
    }
    .spec-value {
      font-size: 18px;
      font-weight: 600;
      color: #f1f5f9;
    }
    .spec-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #64748b;
      margin-top: 4px;
    }
    .section {
      padding: 0 32px 28px;
    }
    .section h2 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.15em;
      color: #94a3b8;
      margin-bottom: 12px;
    }
    .section p {
      font-size: 14px;
      line-height: 1.65;
      color: #cbd5e1;
    }
    .agent {
      margin: 0 32px 32px;
      padding: 20px 24px;
      border: 1px solid #334155;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.8);
    }
    .agent h3 {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #a78bfa;
      margin-bottom: 10px;
    }
    .agent-name {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .agent-meta {
      font-size: 13px;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer {
      text-align: center;
      font-size: 9px;
      color: #475569;
      padding-bottom: 24px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    @media print {
      body { background: #020617; }
      .page { max-width: none; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="cover-wrap">
      <img class="cover" src="${hero}" alt="${title}" />
      <div class="cover-gradient"></div>
    </div>
    <div class="header">
      <p class="brand">${company} · Luxury Collection</p>
      <span class="location">${location}</span>
      <h1>${title}</h1>
      <p class="price">${price}</p>
      <p class="type">${type} · AI-Embedded Listing</p>
    </div>
    <div class="specs">${specCells}</div>
    <div class="section">
      <h2>Architectural Overview</h2>
      <p>${description}</p>
    </div>
    <div class="agent">
      <h3>Your Dedicated Agent</h3>
      <p class="agent-name">Luxury Concierge Desk</p>
      <p class="agent-meta">
        ${company}<br />
        +92 300 555 0199 · concierge@realestate-os.com<br />
        Private viewings by appointment
      </p>
    </div>
    <p class="footer">Generated by RealEstate OS · Smart PDF Luxury Brochure</p>
  </div>
</body>
</html>`;
}

function waitForImages(doc: Document): Promise<void> {
  const images = Array.from(doc.images);
  if (images.length === 0) return Promise.resolve();

  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  ).then(() => undefined);
}

/** Renders brochure HTML in a hidden iframe and triggers Save as PDF via print. */
export async function exportLuxuryBrochure(input: LuxuryBrochureInput): Promise<void> {
  const html = buildBrochureDocument(input);

  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  iframe.setAttribute("aria-hidden", "true");
  iframe.title = "Luxury brochure print frame";
  document.body.appendChild(iframe);

  const printWindow = iframe.contentWindow;
  const doc = printWindow?.document;

  if (!printWindow || !doc) {
    document.body.removeChild(iframe);
    throw new Error("Could not initialize brochure print frame.");
  }

  doc.open();
  doc.write(html);
  doc.close();

  await waitForImages(doc);

  const cleanup = () => {
    if (iframe.parentNode) {
      document.body.removeChild(iframe);
    }
  };

  printWindow.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60_000);

  printWindow.focus();
  printWindow.print();
}
