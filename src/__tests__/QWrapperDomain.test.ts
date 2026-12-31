import { QWrapperDomain, QWrapperSettings } from '..';
import { ExchangeType } from '../models/QWrapperSettings';

const mockChannel = {
  assertExchange: jest.fn(),
  assertQueue: jest.fn(),
  bindQueue: jest.fn(),
  prefetch: jest.fn(),
  close: jest.fn(done => setImmediate(done)),
};
const mockConnection = {
  createChannel: jest.fn(done => setImmediate(done, null, mockChannel)),
  close: jest.fn(done => setImmediate(done)),
};

jest.mock('amqplib/callback_api', () => ({
  connect: jest.fn((_settings, done) => setImmediate(done, null, mockConnection)),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

const settings: QWrapperSettings = {
  exchange: 'amq.fanout',
  connection: {
    protocol: 'amqp',
    hostname: 'localhost',
    port: 5672,
    username: 'admin',
    password: 'admin',
    vhost: 'vhost',
  },
  queue: 'myqueue.events',
  exchangeType: ExchangeType.fanout,
  reconnect: false,
  dleExchange: 'amq.fanout',
  dleQueue: 'myqueue.dle_events',
};

test('Queue manager constructor string url', done => {
  const qw = new QWrapperDomain({
    ...settings,
    connection: 'amqp://admin:admin@localhost:5672/vhost',
  });
  done();
});

test('Queue manager constructor object connectionUrl', done => {
  const qManager = new QWrapperDomain(settings);
  done();
});

test('Close channel returns a promise', async () => {
  const qManager = new QWrapperDomain(settings);
  await qManager.initialize();
  expect(qManager['_channel']).toBeDefined();
  await qManager.close();
  expect(qManager['_channel']).toBeUndefined();
  expect(mockChannel.close).toHaveBeenCalledTimes(1);
  expect(mockConnection.close).not.toHaveBeenCalled();

  await qManager.closeConnection();
  expect(mockChannel.close).toHaveBeenCalledTimes(1);
  expect(mockConnection.close).toHaveBeenCalledTimes(1);
});

test('Close connection returns a promise', async () => {
  const qManager = new QWrapperDomain(settings);
  await qManager.initialize();
  expect(qManager['_channel']).toBeDefined();
  await qManager.closeConnection();
  expect(qManager['_channel']).toBeUndefined();
  expect(qManager['_connection']).toBeUndefined();
  expect(mockChannel.close).toHaveBeenCalledTimes(1);
  expect(mockConnection.close).toHaveBeenCalledTimes(1);
  expect(mockChannel.close.mock.invocationCallOrder[0]).toBeLessThan(mockConnection.close.mock.invocationCallOrder[0]);
});

test('Close connection rejects when the broker reports an error', async () => {
  const qManager = new QWrapperDomain(settings);
  await qManager.initialize();
  const error = new Error('Connection close failed');
  mockConnection.close.mockImplementationOnce(done => setImmediate(done, error));

  await expect(qManager.closeConnection()).rejects.toBe(error);
  expect(qManager['_channel']).toBeUndefined();
});
