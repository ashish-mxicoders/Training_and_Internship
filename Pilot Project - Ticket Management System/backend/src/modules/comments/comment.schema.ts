import {z} from "zod";

export const createCommentSchema = z.object({
    body : z.string().trim().min(1,"Comment cannot be empty").max(2000),
    isInternal : z.boolean().default(false)
})

export type CreateCommentInput = z.infer<typeof createCommentSchema>;