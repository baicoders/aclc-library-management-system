// All /api routes are served by the Express app in server/app.ts (Express parses the body itself).
import { app } from '../../server/app';

export const config = { api: { bodyParser: false, externalResolver: true }, maxDuration: 60 };
export default app;
