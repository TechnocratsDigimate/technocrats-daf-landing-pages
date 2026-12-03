// Local-only compatibility check for the grpc security override; no cloud calls.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, terminate } from 'firebase/firestore';

const require = createRequire(import.meta.url);
const grpc = require('@grpc/grpc-js');
const serialize = value => Buffer.from(JSON.stringify(value));
const deserialize = value => JSON.parse(value.toString());
const service = {
  echo: { path: '/tdx.SecuritySmoke/Echo', requestStream: false, responseStream: false,
    requestSerialize: serialize, requestDeserialize: deserialize,
    responseSerialize: serialize, responseDeserialize: deserialize }
};
const server = new grpc.Server();
server.addService(service, { echo: (call, callback) => callback(null, call.request) });
let client;
try {
  const port = await new Promise((resolve, reject) => server.bindAsync(
    '127.0.0.1:0', grpc.ServerCredentials.createInsecure(),
    (error, value) => error ? reject(error) : resolve(value)));
  const Client = grpc.makeGenericClientConstructor(service, 'SecuritySmoke');
  client = new Client(`127.0.0.1:${port}`, grpc.credentials.createInsecure());
  const result = await new Promise((resolve, reject) => client.echo(
    { message: 'local-only-compatibility-check' }, { deadline: Date.now() + 5000 },
    (error, value) => error ? reject(error) : resolve(value)));
  assert.deepEqual(result, { message: 'local-only-compatibility-check' });
} finally {
  client?.close();
  server.forceShutdown();
}
const app = initializeApp({ projectId: 'local-security-smoke', apiKey: 'synthetic-not-a-credential' }, 'security-smoke');
try {
  assert.equal(getAuth(app).app, app);
  const firestore = getFirestore(app);
  assert.equal(firestore.app, app);
  await terminate(firestore);
} finally {
  await deleteApp(app);
}
console.log('PASS: local gRPC round trip and Firebase Auth/Firestore initialization; no cloud integration or credential test.');
