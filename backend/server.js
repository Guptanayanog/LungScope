const env = require('./config/env');
const { connectDB } = require('./config/db');
const app = require('./app');

async function startServer() {
  try {
    await connectDB();
    console.log('MongoDB connected successfully.');
  } catch (err) {
    console.error('MongoDB initial connection failed:', err.message);
    process.exit(1);
  }

  app.listen(env.port, () => {
    console.log(`LungScope AI Backend listening on http://localhost:${env.port}`);
    console.log(`Swagger API Docs available at http://localhost:${env.port}/api/docs`);
  });
}

startServer();
