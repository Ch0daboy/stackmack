export type Bindings = {
  DB: D1Database;
  KV?: KVNamespace;
  ASSETS?: R2Bucket;
  JOB_QUEUE?: Queue<any>;
  APP_NAME: string;
};

export type Env = Bindings;
