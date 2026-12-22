import { prisma } from "../../config/prisma.js";
import type { JwtPayload } from "../../middlewares/auth.middleware.js";
import { AppError } from "../../utils/AppError.js";
import { assertNotLockedByEscalation, assertTicketReadAccess } from "../tickets/ticket.service.js";
import type { CreateCommentInput } from "./comment.schema.js";

export async  function addComment(ticketId:string,
    user:JwtPayload,
    input:CreateCommentInput
){
const ticket = await assertTicketReadAccess(ticketId,user);

if (ticket.status === "CLOSED") {
      throw new AppError(400, "Cannot reply to a closed ticket.");
}

assertNotLockedByEscalation(ticket, user.role);

//secuirty : customer internal note nhi dekh skta
if(user.role === "USER" && input.isInternal){
      throw new AppError(403, "Forbidden: Customers cannot add internal notes.");
}

return prisma.comment.create({
    data:{
        body: input.body,
        isInternal:input.isInternal,
        ticketId,
        authorId:user.userId,
    },
    include:{
        author:{select:{id:true,name:true,role:true}}
    }
})
}

