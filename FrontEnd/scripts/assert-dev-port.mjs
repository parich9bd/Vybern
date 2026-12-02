import net from 'node:net';

const port = 3000;
const server = net.createServer();

server.once('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} is already in use. Stop the existing frontend process instead of allowing Next.js to select the backend port.`);
    process.exitCode = 1;
    return;
  }
  throw error;
});

server.listen(port, '::', () => server.close());
