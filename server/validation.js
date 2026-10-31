import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(160),
  email: z.string().email('E-mail inválido').max(240).toLowerCase(),
  password: z.string().min(12, 'Senha deve ter pelo menos 12 caracteres').max(100),
});

export const loginSchema = z.object({
  email: z.string().email('E-mail inválido').max(240).toLowerCase(),
  password: z.string().min(1, 'Senha é obrigatória'),
});

export const userSchema = z.object({
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').max(160),
  email: z.string().email('E-mail inválido').max(240).toLowerCase(),
  password: z.string().min(12, 'Senha deve ter pelo menos 12 caracteres').max(100),
  role: z.enum(['admin', 'operator']).default('operator'),
});

export const clientSchema = z.object({
  id: z.string().max(80).optional(),
  name: z.string().min(1, 'Nome é obrigatório').max(160),
  email: z.string().email('E-mail inválido').max(240),
  phone: z.string().max(40).optional(),
  address: z.string().max(240).optional(),
  plan: z.enum(['Básico', 'Premium']),
  status: z.enum(['Ativo', 'Atrasado', 'Suspenso']),
  nextPayment: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (YYYY-MM-DD)'),
  contractStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (YYYY-MM-DD)'),
  notes: z.string().max(2000).optional(),
  equipment: z.array(z.object({
    name: z.string().min(1, 'Nome do equipamento é obrigatório').max(120),
    type: z.enum(['Notebook', 'Desktop']),
    brand: z.string().max(80).optional(),
    model: z.string().max(120).optional(),
  })).max(3).optional(),
});

export const ticketSchema = z.object({
  id: z.string().max(80).optional(),
  clientId: z.string().min(1, 'Cliente é obrigatório').max(80),
  device: z.string().max(120).optional(),
  type: z.enum(['Presencial', 'Remoto']),
  issue: z.string().min(1, 'Descrição do problema é obrigatória').max(2000),
  status: z.enum(['Agendado', 'Em atendimento', 'Aguardando peça', 'Concluído', 'Cancelado']),
  date: z.string().optional().refine(val => !val || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(val), 'Data inválida'),
  notes: z.string().max(2000).optional(),
});

export function validateSchema<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; errors: string[] } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  const errors = result.error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
  return { success: false, errors };
}