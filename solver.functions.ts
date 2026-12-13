import { createServerFn } from '@tanstack/react-start';
import { solverInput } from './solver-schema';
export const solveWithAI = createServerFn({ method: 'POST' }).inputValidator((data: unknown) => solverInput.parse(data)).handler(async ({ data }) => {
  const { solveQuestion } = await import('./solver.server');
  return solveQuestion(data);
});
