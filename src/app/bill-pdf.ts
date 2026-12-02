import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { billTotal, monthLabel, paymentAmount, paymentDateLabel, paymentSourceLabel, type Bill, type Property } from "./portfolio";

const amount = (value: number) => `INR ${paymentAmount.format(value)}`;
const confirmedDate = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

export async function createBillPdf(bill: Bill, property?: Property) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`PropEase bill ${bill.id}`);
  pdf.setCreator("PropEase");
  const pageSize: [number, number] = [595.28, 841.89];
  const page = pdf.addPage(pageSize);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const white = rgb(1, 1, 1);
  const ink = rgb(.06, .09, .16);
  const muted = rgb(.29, .36, .44);
  const teal = rgb(.06, .24, .24);
  const pale = rgb(.93, .96, .95);
  const rule = rgb(.85, .89, .91);
  const left = 44;
  const right = page.getWidth() - left;
  const contentWidth = right - left;
  const proof = bill.payment;

  function text(target: PDFPage, value: string, y: number, {
    x = left, size = 11, emphasis = false, alignRight = false, color = ink,
  } = {}) {
    const font = emphasis ? bold : regular;
    target.drawText(value, {
      x: alignRight ? x - font.widthOfTextAtSize(value, size) : x,
      y, font, size, color,
    });
  }

  function line(target: PDFPage, y: number) {
    target.drawLine({ start: { x: left, y }, end: { x: right, y }, thickness: .75, color: rule });
  }

  function masthead(target: PDFPage, title: string) {
    target.drawRectangle({ x: 0, y: 718, width: target.getWidth(), height: 124, color: teal });
    text(target, "PropEase", 794, { size: 16, color: white, emphasis: true });
    text(target, title, 752, { size: 26, color: white, emphasis: true });
    text(target, bill.id, 794, { x: right, alignRight: true, color: white });
    text(target, monthLabel(bill.month), 752, { x: right, alignRight: true, color: white });
  }

  function footer(target: PDFPage, pageNumber: number, pageCount: number) {
    line(target, 58);
    text(target, "Sample data | PropEase billing preview", 38, { size: 9, color: muted });
    text(target, `${pageNumber} / ${pageCount}`, 38, { x: right, size: 9, color: muted, alignRight: true });
  }

  masthead(page, "Rent and electricity bill");
  const detailRight = left + contentWidth * .62;
  text(page, "BILLED TO", 686, { size: 9, color: teal, emphasis: true });
  text(page, bill.renter, 665, { size: 14, emphasis: true });
  text(page, `${property?.name ?? bill.propertyId} / Unit ${bill.unit}`, 646);
  if (property?.address) text(page, property.address, 629, { color: muted });
  text(page, "BILL STATUS", 686, { x: detailRight, size: 9, color: teal, emphasis: true });
  text(page, bill.status, 665, { x: detailRight, size: 13, emphasis: true });
  const proofStatus = proof?.confirmedAt || bill.status === "Paid"
    ? "Payment confirmed"
    : proof ? "Proof submitted for review" : "No payment proof on file";
  text(page, proofStatus, 646, { x: detailRight, size: 10, color: muted });
  line(page, 610);

  const usage = bill.current - bill.previous;
  text(page, "ELECTRICITY METER", 588, { size: 9, color: teal, emphasis: true });
  [
    ["Previous reading", `${bill.previous.toLocaleString("en-IN")} kWh`],
    ["Current reading", `${bill.current.toLocaleString("en-IN")} kWh`],
    ["Consumption", `${usage.toLocaleString("en-IN")} kWh`],
    ["Unit rate", `${amount(bill.rate)} / kWh`],
  ].forEach(([label, value], index) => {
    const x = left + index * contentWidth / 4;
    text(page, label, 564, { x, size: 10, color: muted });
    text(page, value, 546, { x, size: 12, emphasis: true });
  });

  page.drawRectangle({ x: left, y: 490, width: contentWidth, height: 28, color: pale });
  text(page, "DESCRIPTION", 500, { x: left + 12, size: 9, emphasis: true, color: teal });
  text(page, "AMOUNT", 500, { x: right - 12, size: 9, emphasis: true, alignRight: true, color: teal });
  text(page, "Monthly rent", 470, { x: left + 12 });
  text(page, amount(bill.rent), 470, { x: right - 12, alignRight: true });
  line(page, 458);
  text(page, "Electricity charges", 439, { x: left + 12 });
  text(page, amount(usage * bill.rate), 439, { x: right - 12, alignRight: true });
  line(page, 426);
  text(page, "Total bill", 400, { size: 16, emphasis: true, color: teal });
  text(page, amount(billTotal(bill)), 400, { x: right, size: 16, emphasis: true, alignRight: true, color: teal });
  if (bill.status !== "Awaiting approval") {
    text(page, "Balance due", 378, { size: 11, color: muted });
    text(page, amount(bill.status === "Paid" ? 0 : billTotal(bill)), 378, { x: right, alignRight: true, color: muted });
  }

  line(page, 358);
  text(page, "PAYMENT RECORD", 335, { size: 9, color: teal, emphasis: true });
  if (proof) {
    const details = [
      ["Method", proof.method],
      ["Amount reported", amount(proof.amount)],
      ["Payment date and time", paymentDateLabel(proof)],
      [proof.method === "UPI" ? "UTR / transaction reference" : "Transaction reference", proof.reference ?? "Not provided"],
      ["Verification", proof.confirmedAt ? `Confirmed ${confirmedDate.format(new Date(proof.confirmedAt))} IST` : "Awaiting landlord confirmation"],
      ["Details source", paymentSourceLabel(proof)],
    ];
    if (proof.screenshotStatus) details.push(["Status on screenshot", proof.screenshotStatus]);
    details.forEach(([label, value], index) => {
      text(page, label, 309 - index * 21, { color: muted });
      text(page, value, 309 - index * 21, { x: right, alignRight: true, emphasis: index === 3 });
    });
    if (proof.screenshot) text(page, "Payment screenshot attached on page 2.", 160, { size: 10, color: muted });
  } else {
    text(page, bill.status === "Paid" ? "Marked as paid. No transaction details attached." : "No payment details submitted for this bill.", 309, { color: muted });
  }

  if (proof?.screenshot) {
    const screenshot = await pdf.embedJpg(await proof.screenshot.arrayBuffer());
    const attachment = pdf.addPage(pageSize);
    masthead(attachment, "Payment screenshot");
    text(attachment, proof.confirmedAt ? "Confirmed by landlord" : "Submitted by renter | Awaiting confirmation", 686, { emphasis: true });
    if (proof.reference) text(attachment, `Transaction reference: ${proof.reference}`, 664, { color: muted });
    const scaled = screenshot.scaleToFit(contentWidth - 20, 542);
    const x = left + (contentWidth - scaled.width) / 2;
    const y = 638 - scaled.height;
    attachment.drawRectangle({ x: x - 8, y: y - 8, width: scaled.width + 16, height: scaled.height + 16, borderColor: rule, borderWidth: .75 });
    attachment.drawImage(screenshot, { x, y, ...scaled });
    footer(attachment, 2, 2);
  }

  footer(page, 1, proof?.screenshot ? 2 : 1);
  return pdf.save();
}
