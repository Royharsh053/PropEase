import { extractPaymentFields, hasExplicitCurrencyAmount, recoverRupeeAmount, type PaymentScanFields } from "./payment-ocr-fields";

export async function readPaymentScreenshot(screenshot: Blob) {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  const assets = "/payment-ocr";
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let finished = false;
  let englishFields: PaymentScanFields | undefined;
  let onWorkerError: (error: unknown) => void = () => {};

  const read = async () => {
    const current = await createWorker("eng", OEM.LSTM_ONLY, {
      workerPath: `${assets}/worker.min.js`,
      corePath: assets,
      langPath: assets,
      workerBlobURL: false,
      errorHandler: (error) => onWorkerError(error),
    });
    if (finished) {
      await current.terminate();
      return {};
    }
    worker = current;
    await current.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
    const { data } = await current.recognize(screenshot);
    englishFields = extractPaymentFields(data.text, data.confidence);
    if (hasExplicitCurrencyAmount(data.text, englishFields.amount)) return englishFields;

    await current.reinitialize("rupee");
    await current.setParameters({
      tessedit_pageseg_mode: PSM.SPARSE_TEXT,
      tessedit_char_whitelist: "₹0123456789,. ",
    });
    const { data: rupee } = await current.recognize(screenshot);
    const amount = recoverRupeeAmount(rupee.text, data.text, englishFields.amount);
    return { ...englishFields, amount: amount ?? englishFields.amount };
  };

  try {
    return await Promise.race([
      new Promise<never>((_, reject) => {
        onWorkerError = reject;
        timeout = setTimeout(() => reject(new Error("Screenshot scan timed out.")), 30_000);
      }),
      read(),
    ]);
  } catch (error) {
    if (englishFields) return englishFields;
    throw error;
  } finally {
    finished = true;
    clearTimeout(timeout);
    await worker?.terminate();
  }
}
