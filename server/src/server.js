import { app } from "./app.js";
import { connectDb } from "./config/db.js";
import { env } from "./config/env.js";

try {
  await connectDb();
  app.listen(env.port, () =>
    console.info(`API listening on http://localhost:${env.port}`),
  );
} catch (error) {
  console.error("Server startup failed", error);
  process.exit(1);
}
