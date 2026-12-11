const { MongoClient } = require('mongodb');

let client;
let database;

async function connectMongo(uri, dbName) {
  if (database) return database;
  client = new MongoClient(uri);
  await client.connect();
  database = client.db(dbName);
  await database.collection('users').createIndex({ email: 1 }, { unique: true });
  return database;
}

function getDatabase() {
  if (!database) throw new Error('MongoDB has not been connected');
  return database;
}

async function closeMongo() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
}

module.exports = { connectMongo, getDatabase, closeMongo };
