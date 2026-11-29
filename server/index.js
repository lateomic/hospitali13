import { createApp } from './app.js';
import { config } from './config.js';
import { cleanupSessions } from './db.js';

const app = createApp();
const timer = setInterval(cleanupSessions, 60 * 60 * 1000);
timer.unref();

app.listen(config.port, config.host, () => {
  console.log(`HOSPITALI'13 écoute sur http://127.0.0.1:${config.port}`);
});
