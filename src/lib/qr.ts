import QRCode from "qrcode";
import PDFDocument from "pdfkit";

export async function generateQrSvg(url: string, darkColor = "#17181C", lightColor = "#FFFFFF"): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 2,
    width: 360,
    color: { dark: darkColor, light: lightColor },
  });
}

export async function generateQrPngBuffer(url: string, darkColor = "#17181C", lightColor = "#FFFFFF"): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    margin: 2,
    width: 900,
    color: { dark: darkColor, light: lightColor },
  });
}

export async function generateQrDataUrl(url: string, darkColor = "#17181C", lightColor = "#FFFFFF"): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 2,
    width: 420,
    color: { dark: darkColor, light: lightColor },
  });
}

export async function generatePrintableCardPdf(params: {
  venueName: string;
  label: string;
  subtitle: string;
  targetUrl: string;
  theme: "cream" | "obsidian";
  accentColor: string;
  brandFooter: string;
}): Promise<Buffer> {
  const isDark = params.theme === "obsidian";
  const bg = isDark ? "#111214" : "#FAF7F2";
  const cardBg = isDark ? "#1A1C21" : "#FFFFFF";
  const ink = isDark ? "#FFFFFF" : "#17181C";
  const muted = isDark ? "#9CA1AB" : "#635D53";
  const qrDark = isDark ? "#17181C" : "#17181C";

  const qrPng = await generateQrPngBuffer(params.targetUrl, qrDark, "#FFFFFF");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A5", margin: 0 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Full bleed background
    doc.rect(0, 0, doc.page.width, doc.page.height).fill(bg);

    // Decorative outer gold border
    doc
      .roundedRect(24, 24, doc.page.width - 48, doc.page.height - 48, 16)
      .lineWidth(1.5)
      .strokeColor(params.accentColor)
      .stroke();

    // Inner elevated card
    doc
      .roundedRect(38, 38, doc.page.width - 76, doc.page.height - 76, 12)
      .fill(cardBg);

    // Top eyebrow
    doc
      .fillColor(params.accentColor)
      .fontSize(10)
      .font("Helvetica-Bold")
      .text(params.venueName.toUpperCase(), 48, 66, {
        width: doc.page.width - 96,
        align: "center",
        characterSpacing: 2,
      });

    // Main headline
    doc
      .fillColor(ink)
      .fontSize(26)
      .font("Helvetica-Bold")
      .text("Scan for 10% Off", 48, 96, {
        width: doc.page.width - 96,
        align: "center",
      });

    doc
      .fillColor(muted)
      .fontSize(12)
      .font("Helvetica")
      .text(params.subtitle, 56, 130, {
        width: doc.page.width - 112,
        align: "center",
      });

    // QR frame
    const qrSize = 210;
    const qrX = (doc.page.width - qrSize) / 2;
    const qrY = 175;
    doc
      .roundedRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24, 14)
      .fill("#FFFFFF");
    doc
      .roundedRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24, 14)
      .lineWidth(1)
      .strokeColor(params.accentColor)
      .stroke();
    doc.image(qrPng, qrX, qrY, { width: qrSize, height: qrSize });

    // Placement label pill
    doc
      .fillColor(ink)
      .fontSize(13)
      .font("Helvetica-Bold")
      .text(params.label, 48, 422, {
        width: doc.page.width - 96,
        align: "center",
      });

    doc
      .fillColor(muted)
      .fontSize(10)
      .font("Helvetica")
      .text("No app download • Takes 10 seconds • Valid on your next visit", 48, 444, {
        width: doc.page.width - 96,
        align: "center",
      });

    doc
      .fillColor(muted)
      .fontSize(8.5)
      .font("Helvetica")
      .text(params.targetUrl, 48, 496, {
        width: doc.page.width - 96,
        align: "center",
      });

    doc
      .fillColor(params.accentColor)
      .fontSize(8.5)
      .font("Helvetica-Bold")
      .text(`Powered by ${params.brandFooter}`, 48, 520, {
        width: doc.page.width - 96,
        align: "center",
      });

    doc.end();
  });
}
