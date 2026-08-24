/** server 端使用的上报数据类型（与 SDK 保持一致） */
export interface ReportData {
  type: string;
  appId: string;
  userId?: string;
  time: number;
  pageUrl: string;
  pageTitle?: string;
  device?: {
    browser: string;
    browserVersion: string;
    os: string;
    osVersion: string;
    deviceType: string;
    screen: string;
    viewport: string;
    language: string;
    networkType?: string;
  };
  release?: string;
  environment?: string;
  message?: string;
  stack?: string;
  filename?: string;
  lineNo?: number;
  colNo?: number;
  metrics?: Array<{ name: string; value: number }>;
  request?: { method: string; url: string; duration: number; status: number; success?: boolean; errorMessage?: string };
  success?: boolean;
  breadcrumbs?: Array<{ type: string; message: string; pageUrl: string; time: number; data?: Record<string, unknown> }>;
  seq?: number;
  [key: string]: unknown;
}
