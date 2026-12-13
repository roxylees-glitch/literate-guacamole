import { z } from 'zod';
export const solverInput = z.object({
  text: z.string().max(4000),
  image: z.string().max(3_500_000).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).optional(),
  recheck: z.boolean().default(false),
}).refine((data) => !data.image || data.image.startsWith('/9j/'), 'The image must be a JPEG created by the capture or upload tool.').refine((data) => data.text.trim().length > 0 || (data.image?.length ?? 0) > 0, 'Enter a question or add an image.');
export type SolverInput = z.infer<typeof solverInput>;
export type SolverPart = { label: string; answer: string; explanation: string };
export type SolverAnswer = { answer: string; explanation: string; rule: string; source: 'local' | 'ai'; warning?: string; parts?: SolverPart[] };
export type SolverResponse = { result: SolverAnswer | null; error: string };
