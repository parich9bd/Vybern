import { z } from 'zod';

export const initiatePaymentSchema = z.object({ orderId: z.string().min(1).max(32) });
export const paymentParamsSchema = z.object({ paymentId: z.string().min(1).max(32) });
export const mockPaymentActionSchema = z.object({ action: z.enum(['success', 'fail', 'cancel']) });
export type MockPaymentAction = z.infer<typeof mockPaymentActionSchema>['action'];
export const zarinpalCallbackSchema = z.object({ Authority: z.string().trim().min(16).max(128).regex(/^[A-Za-z0-9_-]+$/), Status: z.enum(['OK', 'NOK']) });
