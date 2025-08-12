export default {
  // This will be used if queues are enabled and bound
  async queue(batch: MessageBatch<any>, env: Env, ctx: ExecutionContext) {
    for (const msg of batch.messages) {
      // process each message
      console.log("Job:", msg.body);
    }
  }
}
