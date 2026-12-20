import { OrderStatus, PaymentProvider as PaymentProviderName, PaymentStatus, Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../lib/errors.js';
import { OrderService } from '../orders/order.service.js';
import { DiscountService } from '../discounts/discount.service.js';
import type { PaymentProvider } from './payment.provider.js';
import type { MockPaymentAction } from './payment.schemas.js';
import { NotificationOutboxService } from '../notifications/notification-outbox.service.js';

const paymentInclude = {
  order: { include: { items: true } },
  attempts: { orderBy: { createdAt: 'desc' as const } },
};
type PaymentWithDetails = Prisma.PaymentGetPayload<{ include: typeof paymentInclude }>;

function serialisePayment(payment: PaymentWithDetails) {
  return {
    id: payment.id,
    orderId: payment.orderId,
    provider: payment.provider,
    status: payment.status,
    amount: { amountMinor: payment.amountMinor, currency: payment.currency },
    expiresAt: payment.expiresAt?.toISOString() ?? null,
    verifiedAt: payment.verifiedAt?.toISOString() ?? null,
    createdAt: payment.createdAt.toISOString(),
  };
}

export class PaymentService {
  private readonly orders: OrderService;
  private readonly discounts = new DiscountService();
  private readonly notifications: NotificationOutboxService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly provider: PaymentProvider,
    private readonly isDevelopment: boolean,
  ) {
    this.orders = new OrderService(prisma);
    this.notifications = new NotificationOutboxService(prisma);
  }

  private async transaction<T>(action: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      try {
        return await this.prisma.$transaction(action, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error: unknown) {
        const details = error instanceof Error ? error.message : '';
        const isSerializableConflict = details.includes('write conflict') || details.includes('could not serialize access')
          || (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2034' || (error.code === 'P2010' && String(error.meta?.code) === '40001')));
        if (!isSerializableConflict || attempt === 9) throw error;
        await new Promise((resolve) => setTimeout(resolve, 10 * (attempt + 1)));
      }
    }
    throw new Error('Unreachable transaction state');
  }

  private assertMockEnabled(): void {
    if (!this.isDevelopment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
  }

  async initiate(userId: string, orderId: string) {
    let paymentId: string;
    let redirectUrl: string | undefined;
    try {
      paymentId = await this.transaction(async (tx) => {
        const now = new Date();
        await this.orders.releaseExpiredReservations(tx, now);
        const order = await tx.order.findFirst({ where: { id: orderId, userId }, include: { payment: true } });
        if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
        if (order.status !== OrderStatus.PENDING_PAYMENT || !order.reservationExpiresAt || order.reservationExpiresAt <= now) {
          throw new AppError(409, 'ORDER_NOT_PAYABLE', 'Order is not payable');
        }
        if (order.payment?.status === PaymentStatus.SUCCEEDED) return order.payment.id;
        if (order.payment?.status === PaymentStatus.PENDING) return order.payment.id;
        if (order.payment?.status === PaymentStatus.CANCELLED || order.payment?.status === PaymentStatus.EXPIRED) {
          throw new AppError(409, 'ORDER_NOT_PAYABLE', 'Order is not payable');
        }
        const request = await this.provider.createPayment({ amountMinor: order.totalMinor, currency: order.currency, expiresAt: order.reservationExpiresAt }).catch(() => {
          throw new AppError(503, 'PAYMENT_PROVIDER_UNAVAILABLE', 'Payment provider is unavailable');
        });
        redirectUrl = request.redirectUrl;
        if (order.payment) {
          await tx.payment.update({
            where: { id: order.payment.id },
            data: {
              provider: request.provider, amountMinor: order.totalMinor, currency: order.currency, status: PaymentStatus.PENDING,
              expiresAt: order.reservationExpiresAt, verifiedAt: null,
              attempts: { create: { providerReference: request.providerReference, amountMinor: order.totalMinor, currency: order.currency, expiresAt: order.reservationExpiresAt } },
            },
          });
          return order.payment.id;
        }
        const payment = await tx.payment.create({
          data: {
            orderId: order.id, provider: request.provider, amountMinor: order.totalMinor, currency: order.currency, status: PaymentStatus.PENDING, expiresAt: order.reservationExpiresAt,
            attempts: { create: { providerReference: request.providerReference, amountMinor: order.totalMinor, currency: order.currency, expiresAt: order.reservationExpiresAt } },
          },
          select: { id: true },
        });
        return payment.id;
      });
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const payment = await this.prisma.payment.findFirst({ where: { orderId, order: { userId } }, select: { id: true } });
        if (!payment) throw error;
        paymentId = payment.id;
      } else throw error;
    }
    const response = await this.get(userId, paymentId);
    return redirectUrl ? { ...response, redirectUrl } : response;
  }

  async get(userId: string, paymentId: string) {
    await this.orders.expirePendingOrders();
    const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, order: { userId } }, include: paymentInclude });
    if (!payment) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
    return { data: serialisePayment(payment) };
  }

  async mockAction(userId: string, paymentId: string, action: MockPaymentAction) {
    this.assertMockEnabled();
    const payment = await this.transaction(async (tx) => {
      const now = new Date();
      await this.orders.releaseExpiredReservations(tx, now);
      const current = await tx.payment.findFirst({ where: { id: paymentId, order: { userId } }, include: paymentInclude });
      if (!current || current.provider !== PaymentProviderName.MOCK) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
      if (current.status === PaymentStatus.SUCCEEDED) return current;
      if (current.status !== PaymentStatus.PENDING || current.order.status !== OrderStatus.PENDING_PAYMENT || !current.order.reservationExpiresAt || current.order.reservationExpiresAt <= now) {
        throw new AppError(409, 'PAYMENT_NOT_PAYABLE', 'Payment is not payable');
      }
      if (current.amountMinor !== current.order.totalMinor || current.currency !== current.order.currency) {
        throw new AppError(409, 'PAYMENT_AMOUNT_MISMATCH', 'Payment amount does not match order');
      }
      const attempt = current.attempts.find((item) => item.status === PaymentStatus.PENDING);
      if (!attempt) throw new AppError(409, 'PAYMENT_NOT_PAYABLE', 'Payment is not payable');

      if (action === 'success') return this.settleSucceeded(tx, current, attempt.id, now);
      return this.settleUnsuccessful(tx, current, attempt.id, action === 'cancel' ? PaymentStatus.CANCELLED : PaymentStatus.FAILED, action === 'cancel' ? 'MOCK_CANCELLED' : 'MOCK_FAILED', now);
    });
    return { data: serialisePayment(payment) };
  }

  private async settleSucceeded(tx: Prisma.TransactionClient, payment: PaymentWithDetails, attemptId: string, now: Date) {
    for (const item of payment.order.items) {
      if (!item.variantId) throw new AppError(409, 'INVENTORY_INCONSISTENT', 'Inventory reconciliation is required');
      const settled = await tx.$executeRaw`UPDATE "ProductVariant" SET "stockReserved" = "stockReserved" - ${item.quantity}, "stockOnHand" = "stockOnHand" - ${item.quantity}, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = ${item.variantId} AND "stockReserved" >= ${item.quantity} AND "stockOnHand" >= ${item.quantity}`;
      if (settled !== 1) throw new AppError(409, 'INVENTORY_INCONSISTENT', 'Inventory reconciliation is required');
    }
    await tx.order.update({ where: { id: payment.orderId }, data: { status: OrderStatus.PAID } });
    await this.discounts.consumeInTransaction(tx, payment.orderId);
    await this.notifications.enqueueInTransaction(tx, 'PAYMENT_SUCCEEDED', payment.orderId, { orderId: payment.orderId, paymentId: payment.id });
    await tx.paymentAttempt.update({ where: { id: attemptId }, data: { status: PaymentStatus.SUCCEEDED, completedAt: now } });
    return tx.payment.update({ where: { id: payment.id }, data: { status: PaymentStatus.SUCCEEDED, verifiedAt: now }, include: paymentInclude });
  }

  private async settleUnsuccessful(tx: Prisma.TransactionClient, payment: PaymentWithDetails, attemptId: string, status: typeof PaymentStatus.CANCELLED | typeof PaymentStatus.FAILED | typeof PaymentStatus.EXPIRED, failureCode: string, now: Date) {
    if (status === PaymentStatus.CANCELLED || status === PaymentStatus.EXPIRED) {
      const changed = await tx.order.updateMany({ where: { id: payment.orderId, status: OrderStatus.PENDING_PAYMENT }, data: { status: status === PaymentStatus.EXPIRED ? OrderStatus.EXPIRED : OrderStatus.CANCELLED } });
      if (changed.count === 1) {
        for (const item of payment.order.items) if (item.variantId) {
          const released = await tx.productVariant.updateMany({ where: { id: item.variantId, stockReserved: { gte: item.quantity } }, data: { stockReserved: { decrement: item.quantity } } });
          if (released.count !== 1) throw new AppError(409, 'INVENTORY_INCONSISTENT', 'Inventory reconciliation is required');
        }
        await this.discounts.releaseInTransaction(tx, payment.orderId);
        await this.notifications.enqueueInTransaction(tx, status === PaymentStatus.CANCELLED ? 'ORDER_CANCELLED' : 'PAYMENT_FAILED', payment.orderId, { orderId: payment.orderId, paymentId: payment.id });
      }
    } else await this.notifications.enqueueInTransaction(tx, 'PAYMENT_FAILED', payment.orderId, { orderId: payment.orderId, paymentId: payment.id });
    await tx.paymentAttempt.update({ where: { id: attemptId }, data: { status, completedAt: now, failureCode } });
    return tx.payment.update({ where: { id: payment.id }, data: { status }, include: paymentInclude });
  }

  async handleZarinpalCallback(authority: string, status: string) {
    await this.orders.expirePendingOrders();
    const pending = await this.prisma.payment.findFirst({ where: { provider: PaymentProviderName.ZARINPAL, attempts: { some: { providerReference: authority } } }, include: paymentInclude });
    if (!pending) return { state: 'unknown' as const };
    if (pending.status === PaymentStatus.SUCCEEDED) return { state: 'succeeded' as const, paymentId: pending.id };
    const now = new Date();
    if (pending.status !== PaymentStatus.PENDING || pending.order.status !== OrderStatus.PENDING_PAYMENT || !pending.expiresAt || pending.expiresAt <= now) {
      return { state: 'expired' as const, paymentId: pending.id };
    }
    const attempt = pending.attempts.find((item) => item.providerReference === authority && item.status === PaymentStatus.PENDING);
    if (!attempt) return { state: 'failed' as const, paymentId: pending.id };
    const verified = status === 'OK' ? await this.provider.verifyPayment({ providerReference: authority, amountMinor: pending.amountMinor, currency: pending.currency }).catch(() => { throw new AppError(503, 'PAYMENT_PROVIDER_UNAVAILABLE', 'Payment provider is unavailable'); }) : { succeeded: false, alreadyVerified: false, failureCode: 'ZARINPAL_CANCELLED' };
    const settled = await this.transaction(async (tx) => {
      const current = await tx.payment.findUnique({ where: { id: pending.id }, include: paymentInclude });
      if (!current || current.status === PaymentStatus.SUCCEEDED) return current;
      const currentAttempt = current.attempts.find((item) => item.providerReference === authority && item.status === PaymentStatus.PENDING);
      if (!currentAttempt || current.amountMinor !== current.order.totalMinor || current.currency !== current.order.currency) return current;
      return verified.succeeded ? this.settleSucceeded(tx, current, currentAttempt.id, new Date()) : this.settleUnsuccessful(tx, current, currentAttempt.id, status === 'OK' ? PaymentStatus.FAILED : PaymentStatus.CANCELLED, verified.failureCode ?? 'ZARINPAL_FAILED', new Date());
    });
    return { state: settled?.status === PaymentStatus.SUCCEEDED ? 'succeeded' as const : settled?.status === PaymentStatus.CANCELLED ? 'cancelled' as const : 'failed' as const, paymentId: pending.id };
  }
}
