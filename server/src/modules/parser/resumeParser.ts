import { Readable } from 'stream';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import { createWorker } from 'tesseract.js';
import { AppError } from '../../middleware/errorHandler';

export interface ParsedResume {
  text: string;
  sourceType: 'PDF' | 'WORD' | 'IMAGE';
  fileName: string;
}

const PARSE_TIMEOUT = 30000;

const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, errorMsg: string): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => {
        reject(new AppError(errorMsg, 408));
      }, timeoutMs);
    }),
  ]);
};

const isPasswordError = (err: any): boolean => {
  if (!err) return false;
  const msg = (err.message || err.toString() || '').toLowerCase();
  return (
    msg.includes('password') ||
    msg.includes('encrypt') ||
    msg.includes('invalidpassword') ||
    msg.includes('解密') ||
    msg.includes('密码')
  );
};

export class ResumeParser {
  private worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  private workerInitPromise: Promise<any> | null = null;

  private async getWorker() {
    if (!this.worker) {
      if (!this.workerInitPromise) {
        this.workerInitPromise = createWorker('chi_sim+eng')
          .then(worker => {
            this.worker = worker;
            return worker;
          })
          .catch(err => {
            this.workerInitPromise = null;
            throw err;
          });
      }
      return this.workerInitPromise;
    }
    return this.worker;
  }

  async parse(fileBuffer: Buffer, fileName: string): Promise<ParsedResume> {
    const ext = fileName.toLowerCase().split('.').pop();

    switch (ext) {
      case 'pdf':
        return this.parsePdf(fileBuffer, fileName);
      case 'doc':
      case 'docx':
        return this.parseWord(fileBuffer, fileName);
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'bmp':
      case 'tiff':
        return this.parseImage(fileBuffer, fileName);
      default:
        throw new AppError(`不支持的文件格式: .${ext}。支持 PDF、Word、图片格式。`, 400);
    }
  }

  private async parsePdf(buffer: Buffer, fileName: string): Promise<ParsedResume> {
    try {
      const data = await withTimeout(
        pdfParse(buffer).catch(err => {
          if (isPasswordError(err)) {
            throw new AppError(`PDF 文件已加密，请提供无密码的文件：${fileName}`, 400);
          }
          throw err;
        }),
        PARSE_TIMEOUT,
        `PDF 解析超时（超过 ${PARSE_TIMEOUT / 1000} 秒），文件可能过大或损坏：${fileName}`
      );

      if (!data.text || data.text.trim().length === 0) {
        throw new AppError(`PDF 内容为空或为扫描件，请使用图片格式上传：${fileName}`, 400);
      }

      return {
        text: data.text,
        sourceType: 'PDF',
        fileName,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (isPasswordError(err)) {
        throw new AppError(`PDF 文件已加密，请提供无密码的文件：${fileName}`, 400);
      }
      throw new AppError(`PDF 解析失败：${fileName}，文件可能已损坏或格式不兼容`, 400);
    }
  }

  private async parseWord(buffer: Buffer, fileName: string): Promise<ParsedResume> {
    try {
      const result = await withTimeout(
        mammoth.extractRawText({ buffer }),
        PARSE_TIMEOUT,
        `Word 解析超时（超过 ${PARSE_TIMEOUT / 1000} 秒）：${fileName}`
      );

      return {
        text: result.value,
        sourceType: 'WORD',
        fileName,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Word 解析失败：${fileName}，文件可能已损坏`, 400);
    }
  }

  private async parseImage(buffer: Buffer, fileName: string): Promise<ParsedResume> {
    try {
      const worker = await this.getWorker();
      const stream = Readable.from(buffer);

      const result = await withTimeout<any>(
        worker.recognize(stream as any),
        PARSE_TIMEOUT * 2,
        `图片 OCR 识别超时（超过 ${PARSE_TIMEOUT * 2 / 1000} 秒）：${fileName}`
      );

      const { data } = result;

      if (!data.text || data.text.trim().length === 0) {
        throw new AppError(`图片无法识别出文字，请确保图片清晰：${fileName}`, 400);
      }

      return {
        text: data.text,
        sourceType: 'IMAGE',
        fileName,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`图片 OCR 识别失败：${fileName}，请确保图片清晰`, 400);
    }
  }

  async terminate() {
    if (this.worker) {
      await this.worker.terminate().catch(() => {});
      this.worker = null;
      this.workerInitPromise = null;
    }
  }
}

export const resumeParser = new ResumeParser();
