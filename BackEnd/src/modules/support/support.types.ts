import type { z } from 'zod';
import type { adminTicketListQuerySchema, createTicketSchema, ticketListQuerySchema } from './support.schemas.js';

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>;
export type AdminTicketListQuery = z.infer<typeof adminTicketListQuerySchema>;
