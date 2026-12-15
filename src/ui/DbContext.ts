// Gives every screen piece the device's database without passing it through each component.
import { createContext, useContext } from 'react';
import type { CollectionDb } from '../data/db';

export const DbContext = createContext<CollectionDb | null>(null);

export function useDb(): CollectionDb {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb needs a DbContext.Provider around the app');
  return db;
}
