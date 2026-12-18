import {Redis} from "ioredis"
import {env} from "./env.js"
import {logger} from "./logger.js"

// BullMQ Queue aur Worker dono is shared Redis connection config ko use karenge

export const redisConnection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest :null,
    enableReadyCheck:false
})

redisConnection.on("error",(err)=>{
    logger.error({err}, "Redis connection error")
})