import { z } from "zod";

export const ActionItemFields = z.object({
  task: z.string().trim().min(1).max(500),
  owner: z.string().trim().min(1).max(100),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  dueText: z.string().trim().max(100).nullable(),
  priority: z.enum(["high", "medium", "low"]),
  status: z.enum(["open", "done"]),
});
