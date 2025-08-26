import { MongoClient, Db } from 'mongodb';

const uri = process.env.DATABASE_URL;

if (!uri) {
  throw new Error('Please define the DATABASE_URL environment variable inside .env.local');
}

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (process.env.NODE_ENV === 'development') {
  // In development mode, use a global variable so that the client is preserved across module reloads
  // Learn more in https://pris.ly/d/client-management-nextjs
  if (!global._mongoClientPromise) {
    client = new MongoClient(uri);
    global._mongoClientPromise = client.connect();
  }
  clientPromise = global._mongoClientPromise;
} else {
  // In production mode, it's best to not use a global variable.
  client = new MongoClient(uri);
  clientPromise = client.connect();
}

// Export a module-scoped MongoClient promise. By doing this in a
// separate module, the client can be shared across functions.
export { clientPromise };

// Helper function to get the database instance
export async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db(); // Connects to the database specified in the URI, or 'test' if not specified
}
